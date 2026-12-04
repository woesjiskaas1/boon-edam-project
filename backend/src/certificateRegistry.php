<?php

class CertificateRegistryException extends RuntimeException {}

final class CertificateRegistry
{
    private const AWARD_DEFAULTS = [
        'certificate_number' => null,
        'issuer' => null,
        'issue_date' => null,
        'expiry_date' => null,
        'has_no_expiry' => 0,
    ];

    public function __construct(private PDO $connection) {}

    public function certificates(?string $name = null): array
    {
        $types = $name === null
            ? $this->query('SELECT * FROM certificate_type ORDER BY name')->fetchAll(PDO::FETCH_ASSOC)
            : $this->query('SELECT * FROM certificate_type WHERE name = ?', [$name])->fetchAll(PDO::FETCH_ASSOC);
        return $this->withLinkedSkills($types);
    }

    public function saveCertificate(?array $input, ?string $certificateId = null): array
    {
        $input = self::body($input);
        $certificateId = $certificateId === null ? null : self::positiveId($certificateId, 'soort bewijs');
        $values = self::textFields($input, ['name' => 255, 'category' => 255, 'description' => 65535], $certificateId === null);
        if (array_key_exists('kind', $input)) {
            if (!in_array($input['kind'], ['certificate', 'diploma', 'qualification'], true)) {
                throw new CertificateRegistryException('Kies een geldig soort bewijs.', 422);
            }
            $values['kind'] = $input['kind'];
        }
        if (array_key_exists('validity_period_months', $input)) {
            $months = $input['validity_period_months'];
            if ($months !== null && (!is_int($months) || $months < 0 || $months > 2147483647)) {
                throw new CertificateRegistryException('Vul de geldigheid in als een geheel aantal maanden vanaf nul.', 422);
            }
            $values['validity_period_months'] = $months;
        }
        if (array_key_exists('is_active', $input)) {
            $values['is_active'] = self::flag($input['is_active'], 'actief');
        }
        $skillIds = array_key_exists('skill_ids', $input) ? self::skillIds($input['skill_ids']) : null;

        try {
            return $this->transaction(function () use ($certificateId, $values, $skillIds) {
                if ($certificateId !== null) {
                    $this->requireCertificate($certificateId, true);
                }
                if ($skillIds) {
                    $this->validateSkills($skillIds);
                }
                $id = $this->save('certificate_type', 'certificate_type_id', $certificateId, $values);
                if ($skillIds !== null) {
                    $this->replaceSkills($id, $skillIds);
                }
                return $this->withLinkedSkills([$this->requireCertificate($id)])[0];
            });
        } catch (PDOException $error) {
            self::rethrowWriteError($error, 'Er bestaat al een soort bewijs met deze naam.');
        }
    }

    public function deleteCertificate(string $id): array
    {
        $id = self::positiveId($id, 'soort bewijs');
        return $this->transaction(function () use ($id) {
            $this->requireCertificate($id, true);
            $linkedAward = $this->query(
                'SELECT employee_certificate_id FROM employee_certificate
                 WHERE certificate_type_id = ? LIMIT 1 FOR UPDATE',
                [$id]
            )->fetchColumn();
            if ($linkedAward !== false) {
                throw new CertificateRegistryException('Dit bewijs is aan medewerkers toegekend en kan daarom niet worden verwijderd.', 409);
            }
            $this->query('DELETE FROM certificate_type WHERE certificate_type_id = ?', [$id]);
            return ['deleted' => true];
        });
    }

    public function awards(?string $employeeId = null): array
    {
        $sql = 'SELECT * FROM employee_certificate';
        return ($employeeId === null
            ? $this->query($sql)
            : $this->query($sql . ' WHERE employee_id = ?', [self::positiveId($employeeId, 'medewerker')])
        )->fetchAll(PDO::FETCH_ASSOC);
    }

    public function saveAward(?array $input, ?string $awardId = null): array
    {
        $input = self::body($input);
        $awardId = $awardId === null ? null : self::positiveId($awardId, 'bewijs');
        $values = self::textFields($input, ['certificate_number' => 100, 'issuer' => 255]);
        foreach (['employee_id' => 'medewerker', 'certificate_type_id' => 'soort bewijs'] as $field => $label) {
            if ($awardId === null || array_key_exists($field, $input)) {
                $values[$field] = self::positiveId($input[$field] ?? null, $label);
            }
        }
        foreach (['issue_date' => 'afgiftedatum', 'expiry_date' => 'vervaldatum'] as $field => $label) {
            if (array_key_exists($field, $input)) {
                $values[$field] = self::date($input[$field], $label);
            }
        }
        if (array_key_exists('has_no_expiry', $input)) {
            $values['has_no_expiry'] = self::flag($input['has_no_expiry'], 'geen vervaldatum');
        }
        if (!empty($values['has_no_expiry']) && !array_key_exists('expiry_date', $values)) {
            $values['expiry_date'] = null;
        } elseif (isset($values['expiry_date']) && !array_key_exists('has_no_expiry', $values)) {
            $values['has_no_expiry'] = 0;
        }

        try {
            return $this->transaction(function () use ($awardId, $values) {
                // Every award mutation acquires the affected type locks before locking award rows.
                $previous = $awardId === null ? [] : $this->requireAward($awardId);
                $typeIds = array_unique(array_map('strval', array_filter([
                    $previous['certificate_type_id'] ?? null,
                    $values['certificate_type_id'] ?? null,
                ])));
                sort($typeIds, SORT_STRING);
                foreach ($typeIds as $typeId) {
                    $this->requireCertificate($typeId, true);
                }
                $current = $awardId === null ? [] : $this->requireAward($awardId, true);
                if ($awardId !== null && $current['certificate_type_id'] !== $previous['certificate_type_id']) {
                    throw new CertificateRegistryException('Het bewijs is intussen gewijzigd. Open het opnieuw om verder te gaan.', 409);
                }

                $award = $values + $current + self::AWARD_DEFAULTS;
                self::validateAwardDates($award);
                $employee = $this->query('SELECT employee_id FROM employee WHERE employee_id = ? FOR UPDATE', [$award['employee_id']]);
                if ($employee->fetchColumn() === false) {
                    throw new CertificateRegistryException('Deze medewerker bestaat niet.', 404);
                }
                $employee->closeCursor();
                if ($awardId === null || self::awardIdentity($award) !== self::awardIdentity($current)) {
                    $this->requireUniqueAward($award, $awardId);
                }

                $write = $awardId === null ? $award : $values;
                $savedId = $this->save('employee_certificate', 'employee_certificate_id', $awardId, $write);
                return $this->requireAward($savedId, true);
            });
        } catch (PDOException $error) {
            self::rethrowWriteError($error, 'Deze medewerker heeft al een bewijs van dit type met hetzelfde nummer.');
        }
    }

    public function skills(): array
    {
        return $this->query('SELECT * FROM skill WHERE is_active = TRUE ORDER BY name')->fetchAll(PDO::FETCH_ASSOC);
    }

    public function saveSkill(?array $input, ?string $skillId = null, bool $fromEsco = false): array
    {
        $input = self::body($input);
        $skillId = $skillId === null ? null : self::positiveId($skillId, 'vaardigheid');
        $values = self::textFields($input, [
            'name' => 255,
            'category' => 255,
            'esco_title' => 255,
            'esco_category_code' => 50,
        ], $skillId === null);
        if (array_key_exists('esco_id', $input)) {
            $values['esco_id'] = self::escoUri($input['esco_id']);
            if ($values['esco_id'] === null) {
                $values['esco_title'] = null;
            }
        }
        if (array_key_exists('esco_category_uri', $input)) {
            $values['esco_category_uri'] = self::escoUri($input['esco_category_uri'], true);
        }
        if (array_key_exists('is_active', $input)) {
            $values['is_active'] = self::flag($input['is_active'], 'actief');
        }
        if ($fromEsco) {
            if (!isset($values['esco_id'])) {
                throw new CertificateRegistryException('Kies een geldige ESCO-vaardigheid.', 422);
            }
            $values['esco_title'] ??= $values['name'];
            $existing = $this->findEscoSkill($values['esco_id']);
            if ($existing !== null) {
                return $existing;
            }
        }

        try {
            return $this->transaction(function () use ($skillId, $values) {
                if ($skillId !== null) {
                    $this->requireSkill($skillId, true);
                }
                $id = $this->save('skill', 'skill_id', $skillId, $values);
                return $this->requireSkill($id);
            });
        } catch (PDOException $error) {
            if ($fromEsco && self::databaseError($error) === 1062) {
                $existing = $this->findEscoSkill($values['esco_id']);
                if ($existing !== null) {
                    return $existing;
                }
            }
            self::rethrowWriteError($error, 'Deze vaardigheidsnaam of ESCO-koppeling bestaat al.');
        }
    }

    private function withLinkedSkills(array $types): array
    {
        if ($types === []) {
            return [];
        }
        $ids = array_column($types, 'certificate_type_id');
        $placeholders = self::placeholders($ids);
        $links = $this->query(
            "SELECT link.certificate_type_id, skill.skill_id, skill.name, skill.esco_id, skill.esco_title
             FROM certificate_type_skill link
             JOIN skill ON skill.skill_id = link.skill_id
             WHERE link.certificate_type_id IN ($placeholders)
             ORDER BY skill.name, skill.skill_id",
            $ids
        )->fetchAll(PDO::FETCH_GROUP | PDO::FETCH_ASSOC);
        foreach ($types as &$type) {
            $type['linked_skills'] = $links[$type['certificate_type_id']] ?? [];
        }
        return $types;
    }

    private function replaceSkills(string $id, array $skillIds): void
    {
        $this->query('DELETE FROM certificate_type_skill WHERE certificate_type_id = ?', [$id]);
        $insert = $this->connection->prepare('INSERT INTO certificate_type_skill (certificate_type_id, skill_id) VALUES (?, ?)');
        foreach ($skillIds as $skillId) {
            $insert->execute([$id, $skillId]);
        }
    }

    private function validateSkills(array $skillIds): void
    {
        $placeholders = self::placeholders($skillIds);
        $matches = $this->query("SELECT skill_id FROM skill WHERE skill_id IN ($placeholders)", $skillIds)
            ->fetchAll(PDO::FETCH_COLUMN);
        if (count($matches) !== count($skillIds)) {
            throw new CertificateRegistryException('Een of meer geselecteerde vaardigheden bestaan niet meer.', 422);
        }
    }

    private function requireUniqueAward(array $award, ?string $awardId): void
    {
        $sql = 'SELECT employee_certificate_id FROM employee_certificate
                WHERE employee_id = ? AND certificate_type_id = ?';
        $parameters = [$award['employee_id'], $award['certificate_type_id']];
        if ($award['certificate_number'] !== null && $award['certificate_number'] !== '') {
            $sql .= ' AND certificate_number = ?';
            $parameters[] = $award['certificate_number'];
            $message = 'Deze medewerker heeft al een bewijs van dit type met hetzelfde nummer.';
        } else {
            $sql .= " AND (certificate_number IS NULL OR certificate_number = '')
                      AND issue_date <=> ? AND expiry_date <=> ? AND has_no_expiry = ?";
            array_push($parameters, $award['issue_date'], $award['expiry_date'], $award['has_no_expiry']);
            $message = 'Deze medewerker heeft al een bewijs van dit type met dezelfde datums en geldigheid.';
        }
        if ($awardId !== null) {
            $sql .= ' AND employee_certificate_id <> ?';
            $parameters[] = $awardId;
        }
        if ($this->query($sql . ' LIMIT 1 FOR UPDATE', $parameters)->fetchColumn() !== false) {
            throw new CertificateRegistryException($message, 409);
        }
    }

    private static function awardIdentity(array $award): array
    {
        $number = $award['certificate_number'];
        $identity = [(string) $award['employee_id'], (string) $award['certificate_type_id']];
        if ($number !== null && $number !== '') {
            return [...$identity, $number];
        }
        return [...$identity, null, $award['issue_date'], $award['expiry_date'], (int) $award['has_no_expiry']];
    }

    private static function validateAwardDates(array $award): void
    {
        if ($award['has_no_expiry'] && $award['expiry_date'] !== null) {
            throw new CertificateRegistryException('Kies een vervaldatum of geef aan dat het bewijs geen vervaldatum heeft.', 422);
        }
        if ($award['issue_date'] !== null && $award['expiry_date'] !== null && $award['expiry_date'] < $award['issue_date']) {
            throw new CertificateRegistryException('De vervaldatum mag niet vóór de afgiftedatum liggen.', 422);
        }
    }

    private function requireCertificate(string $id, bool $lock = false): array
    {
        return $this->requireRow('certificate_type', 'certificate_type_id', $id, 'Dit soort bewijs bestaat niet.', $lock);
    }

    private function requireAward(string $id, bool $lock = false): array
    {
        return $this->requireRow('employee_certificate', 'employee_certificate_id', $id, 'Dit bewijs bestaat niet.', $lock);
    }

    private function requireSkill(string $id, bool $lock = false): array
    {
        return $this->requireRow('skill', 'skill_id', $id, 'Deze vaardigheid bestaat niet.', $lock);
    }

    private function requireRow(string $table, string $key, string $id, string $message, bool $lock): array
    {
        $sql = "SELECT * FROM $table WHERE $key = ?" . ($lock ? ' FOR UPDATE' : '');
        $row = $this->query($sql, [$id])->fetch(PDO::FETCH_ASSOC);
        if ($row === false) {
            throw new CertificateRegistryException($message, 404);
        }
        return $row;
    }

    private function findEscoSkill(string $uri): ?array
    {
        $secureUri = 'https://' . substr($uri, strlen('http://'));
        $row = $this->query('SELECT * FROM skill WHERE esco_id IN (?, ?) ORDER BY skill_id LIMIT 1', [$uri, $secureUri])
            ->fetch(PDO::FETCH_ASSOC);
        return $row === false ? null : $row;
    }

    private function transaction(callable $run): mixed
    {
        $this->connection->exec("SET SESSION sql_mode = CONCAT_WS(',', NULLIF(@@SESSION.sql_mode, ''), 'STRICT_ALL_TABLES')");
        $this->connection->beginTransaction();
        try {
            $result = $run();
            $this->connection->commit();
            return $result;
        } catch (Throwable $error) {
            if ($this->connection->inTransaction()) {
                $this->connection->rollBack();
            }
            throw $error;
        }
    }

    private function save(string $table, string $key, ?string $id, array $values): string
    {
        $columns = array_keys($values);
        $parameters = array_values($values);
        if ($id === null) {
            $fields = implode(', ', $columns);
            $placeholders = self::placeholders($values);
            $this->query("INSERT INTO $table ($fields) VALUES ($placeholders)", $parameters);
            return $this->connection->lastInsertId();
        }
        if ($values !== []) {
            $assignments = implode(', ', array_map(static fn ($column) => "$column = ?", $columns));
            $this->query("UPDATE $table SET $assignments WHERE $key = ?", [...$parameters, $id]);
        }
        return $id;
    }

    private function query(string $sql, array $parameters = []): PDOStatement
    {
        $statement = $this->connection->prepare($sql);
        $statement->execute($parameters);
        return $statement;
    }

    private static function placeholders(array $values): string
    {
        return implode(', ', array_fill(0, count($values), '?'));
    }

    private static function body(?array $input): array
    {
        if ($input === null) {
            throw new CertificateRegistryException('Stuur geldige formuliergegevens mee.', 400);
        }
        return $input;
    }

    private static function textFields(array $input, array $limits, bool $requireName = false): array
    {
        $values = [];
        foreach ($limits as $field => $limit) {
            if (array_key_exists($field, $input) || ($field === 'name' && $requireName)) {
                $values[$field] = self::text($input[$field] ?? null, $field, $limit);
                if ($field === 'name' && $values[$field] === null) {
                    throw new CertificateRegistryException('Vul een naam in.', 422);
                }
            }
        }
        return $values;
    }

    private static function text(mixed $value, string $field, int $limit): ?string
    {
        if ($value === null || (is_string($value) && trim($value) === '')) {
            return null;
        }
        if (!is_string($value)) {
            throw new CertificateRegistryException('Vul de tekstvelden correct in.', 422);
        }
        $clean = trim($value);
        $fits = $field === 'description'
            ? strlen($clean) <= $limit
            : preg_match('/\A.{0,' . $limit . '}\z/su', $clean) === 1;
        if (!$fits) {
            throw new CertificateRegistryException('Een van de ingevulde tekstvelden is te lang.', 422);
        }
        return $clean;
    }

    private static function date(mixed $value, string $label): ?string
    {
        if ($value === null || (is_string($value) && trim($value) === '')) {
            return null;
        }
        if (!is_string($value) || !preg_match('/\A([1-9][0-9]{3})-([0-9]{2})-([0-9]{2})\z/', trim($value), $parts)
            || !checkdate((int) $parts[2], (int) $parts[3], (int) $parts[1])) {
            throw new CertificateRegistryException("Vul een geldige $label in.", 422);
        }
        return trim($value);
    }

    private static function flag(mixed $value, string $label): int
    {
        if (!in_array($value, [false, true, 0, 1, '0', '1'], true)) {
            throw new CertificateRegistryException("Kies ja of nee voor ‘$label’.", 422);
        }
        return (int) $value;
    }

    private static function positiveId(mixed $value, string $label): string
    {
        if (!is_int($value) && !is_string($value)) {
            throw new CertificateRegistryException("Kies een geldige $label.", 422);
        }
        $id = ltrim((string) $value, '0');
        if (!preg_match('/\A[1-9][0-9]{0,19}\z/', $id)
            || (strlen($id) === 20 && strcmp($id, '18446744073709551615') > 0)) {
            throw new CertificateRegistryException("Kies een geldige $label.", 422);
        }
        return $id;
    }

    private static function skillIds(mixed $ids): array
    {
        if (!is_array($ids) || !array_is_list($ids)) {
            throw new CertificateRegistryException('Kies de vaardigheden uit de lijst.', 422);
        }
        return array_values(array_unique(array_map(static fn ($id) => self::positiveId($id, 'vaardigheid'), $ids)));
    }

    private static function escoUri(mixed $value, bool $category = false): ?string
    {
        $uri = self::text($value, 'esco_id', 255);
        if ($uri === null) {
            return null;
        }
        $skillPath = 'skill/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}';
        $paths = $category ? $skillPath . '|isced-f/[a-z0-9_-]+' : $skillPath;
        if (!preg_match('~\Ahttps?://data\.europa\.eu/esco/(' . $paths . ')\z~i', $uri, $match)) {
            throw new CertificateRegistryException('Kies een geldige ESCO-bron.', 422);
        }
        return 'http://data.europa.eu/esco/' . strtolower($match[1]);
    }

    private static function databaseError(PDOException $error): int
    {
        return (int) ($error->errorInfo[1] ?? 0);
    }

    private static function rethrowWriteError(PDOException $error, string $duplicate): never
    {
        $code = self::databaseError($error);
        if ($code === 1062) {
            throw new CertificateRegistryException($duplicate, 409, $error);
        }
        if (in_array($code, [1366, 1406, 1452], true)) {
            throw new CertificateRegistryException('Een van de ingevulde waarden kan niet worden opgeslagen. Controleer het formulier.', 422, $error);
        }
        throw $error;
    }
}
