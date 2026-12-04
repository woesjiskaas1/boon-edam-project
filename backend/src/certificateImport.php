<?php

class CertificateImportException extends RuntimeException {}

final class CertificateImport
{
    private const MAX_ROWS = 500;
    private const CATEGORIES = ['Organisatie', 'Techniek', 'Veiligheid'];
    private const FIELDS = ['name', 'description', 'category', 'validity_period_months', 'is_active'];

    public function __construct(private PDO $connection) {}

    public function categories(): array
    {
        $stored = $this->connection->query(
            'SELECT category FROM certificate_type
             WHERE category IS NOT NULL
             ORDER BY category, certificate_type_id'
        )->fetchAll(PDO::FETCH_COLUMN);

        $categories = self::CATEGORIES;
        foreach ($stored as $value) {
            $category = trim($value);
            if ($category !== '' && self::findCategory($category, $categories) === null) {
                $categories[] = $category;
            }
        }

        return $categories;
    }

    public function preview(?array $body): array
    {
        [$rows, $overwrite] = self::readRequest($body);
        [$result] = $this->plan($rows, $overwrite);
        return $result;
    }

    public function commit(?array $body): array
    {
        [$rows, $overwrite] = self::readRequest($body);
        $previewToken = $body['previewToken'] ?? null;
        if (!is_string($previewToken) || !preg_match('/\A[a-f0-9]{64}\z/', $previewToken)) {
            throw new CertificateImportException('Maak eerst een nieuw importvoorbeeld.', 400);
        }

        // Reject values the server would otherwise truncate or replace under a permissive SQL mode.
        $this->connection->exec("SET SESSION sql_mode = CONCAT_WS(',', NULLIF(@@SESSION.sql_mode, ''), 'STRICT_ALL_TABLES')");
        // The locking scan covers existing records and insert gaps in the certificate register.
        $this->connection->exec('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
        $this->connection->beginTransaction();
        try {
            $lock = $this->connection->query('SELECT certificate_type_id FROM certificate_type FOR UPDATE');
            $lock->closeCursor();
            [$result, $writes] = $this->plan($rows, $overwrite);
            if (!hash_equals($result['previewToken'], $previewToken)) {
                throw new CertificateImportException(
                    'Het importvoorbeeld is gewijzigd. Maak een nieuw voorbeeld en controleer de rijen opnieuw.',
                    409
                );
            }
            if ($result['counts']['errors'] > 0) {
                throw new CertificateImportException('Corrigeer de fouten in het importvoorbeeld voordat je importeert.', 422);
            }

            foreach ($writes as $index => $write) {
                $result['rows'][$index]['certificateId'] = $this->write(
                    $write['id'],
                    $write['values'],
                    $result['rows'][$index]['rowNumber']
                );
            }
            $this->connection->commit();
            return $result;
        } catch (Throwable $error) {
            if ($this->connection->inTransaction()) {
                $this->connection->rollBack();
            }
            throw $error;
        }
    }

    private static function readRequest(?array $body): array
    {
        $rows = $body['rows'] ?? null;
        $overwrite = array_key_exists('overwrite', $body ?? []) ? $body['overwrite'] : false;
        if (!is_array($rows) || !array_is_list($rows) || $rows === [] || count($rows) > self::MAX_ROWS) {
            throw new CertificateImportException('Lever 1 tot en met 500 certificaatrijen aan.', 400);
        }
        if (!is_bool($overwrite)) {
            throw new CertificateImportException('Geef aan of bestaande certificaten mogen worden overschreven.', 400);
        }

        $seenRowNumbers = [];
        foreach ($rows as $row) {
            $number = $row['rowNumber'] ?? null;
            $values = $row['values'] ?? null;
            if (!is_int($number) || $number < 1 || isset($seenRowNumbers[$number]) || !is_array($values)) {
                throw new CertificateImportException('Geef voor elke rij een uniek regelnummer en veldwaarden op.', 400);
            }
            $seenRowNumbers[$number] = true;
            foreach ($values as $field => $value) {
                if (!in_array($field, self::FIELDS, true) || ($value !== null && !is_scalar($value))) {
                    throw new CertificateImportException("Rij $number bevat een ongeldig veld of een ongeldige waarde.", 400);
                }
            }
        }

        return [$rows, $overwrite];
    }

    private function plan(array $inputRows, bool $overwrite): array
    {
        $categories = $this->categories();
        $validated = [];
        $names = [];
        foreach ($inputRows as $index => $input) {
            [$values, $errors] = self::validate($input['values'], $categories);
            $validated[$index] = [$values, $errors];
            if (!isset($errors['name'])) {
                $names[$index] = $values['name'];
            }
        }

        $matches = $this->matchNames($names);
        $counts = ['added' => 0, 'updated' => 0, 'skipped' => 0, 'errors' => 0];
        $rows = [];
        $writes = [];
        foreach ($inputRows as $index => $input) {
            [$values, $errors] = $validated[$index];
            $match = $matches[$index] ?? null;
            $existingId = $match['certificate_type_id'] ?? null;
            $row = ['rowNumber' => $input['rowNumber'], 'values' => (object) $values];
            if (isset($names[$index]) && $match === null) {
                $errors['name'] = 'De naam bevat tekens die het certificaatregister niet kan opslaan.';
            }

            if ($errors !== []) {
                $action = 'error';
                $counts['errors']++;
            } elseif ((int) $match['occurrence'] > 1) {
                $action = 'skip';
                $row['reason'] = 'Een eerdere rij in dit bestand heeft dezelfde certificaatnaam.';
            } elseif ($existingId === null) {
                $action = 'add';
                $counts['added']++;
                $writes[$index] = ['id' => null, 'values' => $values + ['is_active' => true]];
            } elseif (!$overwrite) {
                $action = 'skip';
                $row['reason'] = 'Een certificaat met deze naam bestaat al.';
            } else {
                $match['validity_period_months'] = $match['validity_period_months'] === null
                    ? null
                    : (int) $match['validity_period_months'];
                $match['is_active'] = $match['is_active'] === null ? null : (bool) $match['is_active'];
                $changes = array_filter(
                    $values,
                    static fn ($field) => $values[$field] !== $match[$field],
                    ARRAY_FILTER_USE_KEY
                );
                $action = $changes === [] ? 'skip' : 'update';
                if ($action === 'update') {
                    $counts['updated']++;
                    $writes[$index] = ['id' => (string) $existingId, 'values' => $changes];
                } else {
                    $row['reason'] = 'De aangeleverde velden komen overeen met het bestaande certificaat.';
                }
            }

            if ($action === 'skip') {
                $counts['skipped']++;
            }
            $rows[] = $row + ['action' => $action, 'errors' => (object) $errors];
        }

        // The fingerprint changes if relevant register data, mapped values, or decisions change.
        $previewToken = hash('sha256', json_encode([$overwrite, $rows, $matches], JSON_THROW_ON_ERROR));
        return [compact('rows', 'counts', 'previewToken'), $writes];
    }

    private static function validate(array $input, array $categories): array
    {
        $values = [];
        $errors = [];
        foreach (self::FIELDS as $field) {
            if (!array_key_exists($field, $input) && $field !== 'name') {
                continue;
            }
            $value = $input[$field] ?? null;
            $value = is_string($value) ? trim($value) : $value;
            $value = $value === '' ? null : $value;

            if ($field === 'is_active') {
                if ($value === null) {
                    continue;
                }
                $active = match (is_string($value) ? strtolower($value) : $value) {
                    true, 1, '1', 'ja', 'true', 'actief' => true,
                    false, 0, '0', 'nee', 'false', 'inactief' => false,
                    default => null,
                };
                if ($active === null) {
                    $errors[$field] = 'Vul Ja of Nee in (true/false en 1/0 kan ook).';
                } else {
                    $value = $active;
                }
            } elseif ($field === 'validity_period_months' && $value !== null) {
                $integer = self::validity($value);
                if ($integer === null) {
                    $errors[$field] = 'Vul een geheel aantal maanden van 0 t/m 2147483647 in.';
                } else {
                    $value = $integer;
                }
            } elseif ($field === 'name' && $value === null) {
                $errors[$field] = 'Vul de certificaatnaam in.';
            } elseif ($value !== null && !is_string($value)) {
                $errors[$field] = 'Vul tekst in.';
            } elseif ($field === 'description' && $value !== null && strlen($value) > 65535) {
                $errors[$field] = 'De omschrijving mag maximaal 65535 bytes bevatten.';
            } elseif (($field === 'name' || $field === 'category') && $value !== null
                && preg_match('/\A.{0,255}\z/su', $value) !== 1) {
                $errors[$field] = 'Gebruik maximaal 255 tekens.';
            } elseif ($field === 'category' && $value !== null) {
                $category = self::findCategory($value, $categories);
                if ($category === null) {
                    $errors[$field] = 'Kies een bestaande certificaatcategorie.';
                } else {
                    $value = $category;
                }
            }

            $values[$field] = $value;
        }

        return [$values, $errors];
    }

    private static function validity($value): ?int
    {
        if ((!is_string($value) && !is_int($value)) || !preg_match('/\A[0-9]+\z/', (string) $value)) {
            return null;
        }
        $digits = ltrim((string) $value, '0');
        if (strlen($digits) > 10 || (strlen($digits) === 10 && strcmp($digits, '2147483647') > 0)) {
            return null;
        }
        return (int) $digits;
    }

    private static function findCategory(string $name, array $categories): ?string
    {
        foreach ($categories as $category) {
            if (preg_match('/\A' . preg_quote($name, '/') . '\z/iu', $category) === 1) {
                return $category;
            }
        }
        return null;
    }

    private function matchNames(array $names): array
    {
        if ($names === []) {
            return [];
        }
        [$charset, $collation] = $this->connection->query(
            "SELECT CHARACTER_SET_NAME, COLLATION_NAME FROM information_schema.COLUMNS
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'certificate_type' AND COLUMN_NAME = 'name'"
        )->fetch(PDO::FETCH_NUM);
        if (!preg_match('/\A[a-z0-9_]+\z/i', $charset) || !preg_match('/\A[a-z0-9_]+\z/i', $collation)) {
            throw new RuntimeException('Unexpected character set for the certificate name column.');
        }

        $selections = [];
        foreach (array_keys($names) as $index) {
            $selections[] = "SELECT $index AS input_index, CONVERT(? USING utf8mb4) AS original_name";
        }
        $inputs = implode(' UNION ALL ', $selections);
        // Use the unique column's actual collation for both file duplicates and stored matches.
        $statement = $this->connection->prepare(
            "WITH input_names AS ($inputs),
             converted_names AS (
                 SELECT input_index, original_name,
                        CONVERT(original_name USING $charset) COLLATE $collation AS comparison_name
                 FROM input_names
             ), ranked_names AS (
                 SELECT input_index, comparison_name,
                        ROW_NUMBER() OVER (PARTITION BY comparison_name ORDER BY input_index) AS occurrence
                 FROM converted_names
                 WHERE BINARY original_name = BINARY CONVERT(comparison_name USING utf8mb4)
             )
             SELECT n.input_index, n.occurrence, c.certificate_type_id, c.name, c.description,
                    c.category, c.validity_period_months, c.is_active
             FROM ranked_names n
             LEFT JOIN certificate_type c ON c.name = n.comparison_name
             ORDER BY n.input_index"
        );
        $statement->execute(array_values($names));
        return $statement->fetchAll(PDO::FETCH_UNIQUE | PDO::FETCH_ASSOC);
    }

    private function write(?string $id, array $values, int $rowNumber): string
    {
        $columns = array_keys($values);
        $parameters = array_map(static fn ($value) => is_bool($value) ? (int) $value : $value, array_values($values));
        try {
            if ($id === null) {
                $placeholders = implode(', ', array_fill(0, count($columns), '?'));
                $fields = implode(', ', $columns);
                $this->connection->prepare("INSERT INTO certificate_type ($fields) VALUES ($placeholders)")
                    ->execute($parameters);
                return $this->connection->lastInsertId();
            }

            $assignments = implode(', ', array_map(static fn ($column) => "$column = ?", $columns));
            $this->connection->prepare("UPDATE certificate_type SET $assignments WHERE certificate_type_id = ?")
                ->execute([...$parameters, $id]);
            return $id;
        } catch (PDOException $error) {
            $code = (int) ($error->errorInfo[1] ?? 0);
            if ($code === 1062) {
                throw new CertificateImportException("Rij $rowNumber, naam: het certificaat bestaat inmiddels. Maak een nieuw importvoorbeeld.", 409, $error);
            }
            if ($code === 1366 || $code === 1406) {
                preg_match("/['\\x60]([a-z_]+)['\\x60] at row/i", $error->getMessage(), $match);
                $field = match ($match[1] ?? '') {
                    'name' => 'naam',
                    'description' => 'omschrijving',
                    'category' => 'categorie',
                    'validity_period_months' => 'geldigheid',
                    'is_active' => 'actief',
                    default => 'waarde',
                };
                throw new CertificateImportException("Rij $rowNumber, $field: de waarde past niet in het certificaatregister.", 422, $error);
            }
            throw $error;
        }
    }
}
