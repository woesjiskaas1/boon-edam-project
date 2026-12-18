<?php
// # use Namespaces for HTTP request
use Psr\Http\Message\ServerRequestInterface as Request;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Server\RequestHandlerInterface as RequestHandler;
use Slim\Factory\AppFactory;

// # include the Slim framework
require_once __DIR__ . '/../vendor/autoload.php';

// # include DB connection file
require_once __DIR__ . '/../src/config/db.php';
require_once __DIR__ . '/../src/certificateImport.php';
require_once __DIR__ . '/../src/certificateRegistry.php';

try {

$app = AppFactory::create();
$app->addBodyParsingMiddleware();

$jsonResponse = static function (Response $response, $data, int $status = 200) {
    $json = json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($json === false) {
        throw new RuntimeException(json_last_error_msg());
    }

    $response->getBody()->write($json);
    return $response->withStatus($status);
};

$requestBody = static function (Request $request) {
    $body = $request->getParsedBody();
    if (is_object($body)) {
        $body = get_object_vars($body);
    }
    if (is_array($body)) {
        return $body;
    }

    $decoded = json_decode((string) $request->getBody(), true);
    return is_array($decoded) ? $decoded : null;
};

$registryResponse = static function (Response $response, callable $operation, int $status = 200) use ($jsonResponse) {
    try {
        return $jsonResponse($response, $operation(new CertificateRegistry((new db())->connect())), $status);
    } catch (CertificateRegistryException $error) {
        return $jsonResponse($response, ['message' => $error->getMessage()], $error->getCode());
    } catch (Throwable $error) {
        $databaseCode = $error instanceof PDOException ? (int) ($error->errorInfo[1] ?? 0) : 0;
        if (in_array($databaseCode, [1205, 1213], true)) {
            return $jsonResponse($response, ['message' => 'De gegevens worden tegelijk gewijzigd. Probeer het opnieuw.'], 409);
        }
        error_log((string) $error);
        return $jsonResponse($response, ['message' => 'De gegevens konden niet worden verwerkt. Probeer het opnieuw.'], 500);
    }
};

$getEmployeeSkills = static function (PDO $connection, int $employeeId) {
    $query = $connection->prepare(
        'SELECT s.skill_id, s.name
         FROM employee_skill es
         JOIN skill s ON s.skill_id = es.skill_id
         WHERE es.employee_id = ?
         ORDER BY s.name'
    );
    $query->execute([$employeeId]);
    return $query->fetchAll(PDO::FETCH_ASSOC);
};

$app->get('/invitations', function (Request $request, Response $response) use ($jsonResponse) {
    $rows = (new db())->connect()->query(
        'SELECT invitation_id AS id, email, access_role_id AS accessRoleId, created_at AS createdAt
         FROM portal_invitation ORDER BY created_at DESC'
    )->fetchAll(PDO::FETCH_ASSOC);
    return $jsonResponse($response, $rows);
});

$app->post('/invitations', function (Request $request, Response $response) use ($jsonResponse, $requestBody) {
    $body = $requestBody($request) ?? [];
    $email = strtolower(trim((string) ($body['email'] ?? '')));
    $accessRoleId = trim((string) ($body['accessRoleId'] ?? ''));
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        return $jsonResponse($response, ['error' => 'Vul een geldig e-mailadres in.'], 400);
    }
    if (!in_array($accessRoleId, ['admin', 'editor', 'viewer'], true)) {
        return $jsonResponse($response, ['error' => 'Kies een geldige toegangsrol.'], 400);
    }

    $connection = (new db())->connect();
    $insert = $connection->prepare(
        'INSERT INTO portal_invitation (email, access_role_id) VALUES (?, ?)'
    );
    try {
        $insert->execute([$email, $accessRoleId]);
    } catch (PDOException $error) {
        if ((int) ($error->errorInfo[1] ?? 0) === 1062) {
            return $jsonResponse($response, ['error' => 'Dit e-mailadres is al uitgenodigd.'], 409);
        }
        throw $error;
    }

    return $jsonResponse($response, [
        'id' => (int) $connection->lastInsertId(),
        'email' => $email,
        'accessRoleId' => $accessRoleId,
    ], 201);
});

$app->delete('/invitations/{id:\\d+}', function (Request $request, Response $response, array $args) {
    $delete = (new db())->connect()->prepare('DELETE FROM portal_invitation WHERE invitation_id = ?');
    $delete->execute([(int) $args['id']]);
    return $response->withStatus(204);
});


// Show a plain-text endpoint catalogue at /api.
$app->get('/', function (Request $request, Response $response) use ($app) {
    $paths = [];
    foreach ($app->getRouteCollector()->getRoutes() as $route) {
        $path = $route->getPattern();
        if ($path === '/' || strpos($path, '/{routes:') === 0) {
            continue;
        }
        $path = preg_replace('/:([^}]+)/', '', $path);
        $paths[$path] = true;
    }
    $response->getBody()->write(implode("\n", array_keys($paths)) . "\n");
    return $response->withHeader('Content-Type', 'text/plain; charset=utf-8');
});

//ENDPOINT NAME
// ---------------------------------------------------------------------

$app->get('/name/{userInput}', function (Request $request, Response $response, $args) {
    $userName = $args['userInput'];
    $response->getBody()->write(json_encode(['name' => $userName], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    return $response;
});

// ---------------------------------------------------------------------

$app->get('/employee-job-roles', function (Request $request, Response $response) use ($jsonResponse) {
    $rows = (new db())->connect()->query(
        'SELECT er.employee_id, er.job_role_id, r.name
         FROM employee_job_role er
         JOIN job_role r ON r.job_role_id = er.job_role_id
         ORDER BY er.employee_id, r.name'
    )->fetchAll(PDO::FETCH_ASSOC);

    return $jsonResponse($response, $rows);
});

$app->get('/countries', function (Request $request, Response $response) use ($jsonResponse) {
    $rows = (new db())->connect()->query(
        'SELECT country_id, name, code FROM country ORDER BY name'
    )->fetchAll(PDO::FETCH_ASSOC);
    return $jsonResponse($response, $rows);
});

$app->post('/countries', function (Request $request, Response $response) use ($jsonResponse, $requestBody) {
    $body = $requestBody($request) ?? [];
    $name = trim((string) ($body['name'] ?? ''));
    $code = strtoupper(trim((string) ($body['code'] ?? '')));
    if ($name === '' || !preg_match('/^[A-Z]{2}$/', $code)) {
        return $jsonResponse($response, ['error' => 'A country name and two-letter ISO country code are required.'], 400);
    }
    $connection = (new db())->connect();
    $insert = $connection->prepare('INSERT INTO country (name, code) VALUES (?, ?)');
    try {
        $insert->execute([$name, $code]);
    } catch (PDOException $error) {
        if ((int) ($error->errorInfo[1] ?? 0) !== 1062) throw $error;
        $find = $connection->prepare('SELECT country_id, name, code FROM country WHERE name = ? OR code = ? LIMIT 1');
        $find->execute([$name, $code]);
        $existing = $find->fetch(PDO::FETCH_ASSOC);
        if ($existing) return $jsonResponse($response, $existing);
        return $jsonResponse($response, ['error' => 'That ISO country code is already assigned to another country.'], 409);
    }
    return $jsonResponse($response, [
        'country_id' => (int) $connection->lastInsertId(), 'name' => $name, 'code' => $code,
    ], 201);
});

$app->delete('/countries/{id:\\d+}', function (Request $request, Response $response, array $args) use ($jsonResponse) {
    $connection = (new db())->connect();
    $delete = $connection->prepare('DELETE FROM country WHERE country_id = ?');
    try {
        $delete->execute([(int) $args['id']]);
    } catch (PDOException $error) {
        if ((int) ($error->errorInfo[1] ?? 0) === 1451) {
            return $jsonResponse($response, ['error' => 'Delete this country\'s locations before deleting the country.'], 409);
        }
        throw $error;
    }
    return $response->withStatus(204);
});

$app->get('/locations', function (Request $request, Response $response) use ($jsonResponse) {
    $rows = (new db())->connect()->query(
        'SELECT location_id, name, country_id FROM location ORDER BY name'
    )->fetchAll(PDO::FETCH_ASSOC);
    return $jsonResponse($response, $rows);
});

$app->post('/locations', function (Request $request, Response $response) use ($jsonResponse, $requestBody) {
    $body = $requestBody($request) ?? [];
    $name = trim((string) ($body['name'] ?? ''));
    $countryId = filter_var($body['country_id'] ?? null, FILTER_VALIDATE_INT);
    if ($name === '' || !$countryId) {
        return $jsonResponse($response, ['error' => 'A location name and valid country_id are required.'], 400);
    }
    $connection = (new db())->connect();
    $countryCheck = $connection->prepare('SELECT country_id FROM country WHERE country_id = ?');
    $countryCheck->execute([$countryId]);
    if (!$countryCheck->fetchColumn()) {
        return $jsonResponse($response, ['error' => 'The selected country does not exist.'], 404);
    }
    $insert = $connection->prepare('INSERT INTO location (country_id, name) VALUES (?, ?)');
    try {
        $insert->execute([$countryId, $name]);
    } catch (PDOException $error) {
        if ((int) ($error->errorInfo[1] ?? 0) !== 1062) throw $error;
        $find = $connection->prepare('SELECT location_id, name, country_id FROM location WHERE country_id = ? AND name = ?');
        $find->execute([$countryId, $name]);
        return $jsonResponse($response, $find->fetch(PDO::FETCH_ASSOC));
    }
    return $jsonResponse($response, [
        'location_id' => (int) $connection->lastInsertId(), 'name' => $name, 'country_id' => $countryId,
    ], 201);
});

$app->delete('/locations/{id:\\d+}', function (Request $request, Response $response, array $args) {
    $delete = (new db())->connect()->prepare('DELETE FROM location WHERE location_id = ?');
    $delete->execute([(int) $args['id']]);
    return $response->withStatus(204);
});

$app->get('/job-roles', function (Request $request, Response $response) use ($jsonResponse) {
    $connection = (new db())->connect();
    $roles = $connection->query(
        'SELECT job_role_id, name, description, esco_uri, esco_code, esco_title
         FROM job_role
         WHERE is_active = TRUE
         ORDER BY name'
    )->fetchAll(PDO::FETCH_ASSOC);
    $skillsQuery = $connection->prepare(
        'SELECT s.skill_id, s.name
         FROM job_role_skill rs
         JOIN skill s ON s.skill_id = rs.skill_id
         WHERE rs.job_role_id = ?
         ORDER BY s.name'
    );

    foreach ($roles as &$role) {
        $skillsQuery->execute([$role['job_role_id']]);
        $role['skills'] = $skillsQuery->fetchAll(PDO::FETCH_ASSOC);
    }
    unset($role);

    return $jsonResponse($response, $roles);
});

$loadJobRole = static function (PDO $connection, int $roleId): ?array {
    $roleQuery = $connection->prepare(
        'SELECT job_role_id, name, description, esco_uri, esco_code, esco_title
         FROM job_role WHERE job_role_id = ?'
    );
    $roleQuery->execute([$roleId]);
    $role = $roleQuery->fetch(PDO::FETCH_ASSOC);
    if (!$role) return null;

    $skillsQuery = $connection->prepare(
        'SELECT s.skill_id, s.name, s.esco_title
         FROM job_role_skill rs JOIN skill s ON s.skill_id = rs.skill_id
         WHERE rs.job_role_id = ? ORDER BY s.name'
    );
    $skillsQuery->execute([$roleId]);
    $role['skills'] = $skillsQuery->fetchAll(PDO::FETCH_ASSOC);
    return $role;
};

$readSkillIds = static function ($rawSkills): ?array {
    if (!is_array($rawSkills)) return null;
    $ids = [];
    foreach ($rawSkills as $rawId) {
        $id = filter_var($rawId, FILTER_VALIDATE_INT);
        if ($id === false || $id < 1) return null;
        $ids[] = (int) $id;
    }
    return array_values(array_unique($ids));
};

$app->post('/job-roles', function (Request $request, Response $response) use ($jsonResponse, $requestBody, $loadJobRole, $readSkillIds) {
    $body = $requestBody($request) ?? [];
    $name = trim((string) ($body['name'] ?? ''));
    $skillIds = $readSkillIds($body['skills'] ?? []);
    if ($name === '' || $skillIds === null) {
        return $jsonResponse($response, ['error' => 'A role name and a list of valid skill IDs are required.'], 400);
    }

    $connection = (new db())->connect();
    try {
        $connection->beginTransaction();
        if ($skillIds !== []) {
            $placeholders = implode(',', array_fill(0, count($skillIds), '?'));
            $skillCheck = $connection->prepare("SELECT COUNT(*) FROM skill WHERE is_active = TRUE AND skill_id IN ($placeholders)");
            $skillCheck->execute($skillIds);
            if ((int) $skillCheck->fetchColumn() !== count($skillIds)) {
                $connection->rollBack();
                return $jsonResponse($response, ['error' => 'One or more selected skills do not exist or are inactive.'], 422);
            }
        }

        $insert = $connection->prepare(
            'INSERT INTO job_role (name, description, esco_uri, esco_code, esco_title)
             VALUES (?, ?, ?, ?, ?)'
        );
        $insert->execute([
            $name,
            trim((string) ($body['description'] ?? '')) ?: null,
            $body['esco_uri'] ?? null,
            $body['esco_code'] ?? null,
            $body['esco_title'] ?? null,
        ]);
        $roleId = (int) $connection->lastInsertId();

        $insertSkill = $connection->prepare('INSERT INTO job_role_skill (job_role_id, skill_id) VALUES (?, ?)');
        foreach ($skillIds as $skillId) $insertSkill->execute([$roleId, $skillId]);

        $role = $loadJobRole($connection, $roleId);
        $connection->commit();
        return $jsonResponse($response, $role, 201);
    } catch (PDOException $error) {
        if ($connection->inTransaction()) $connection->rollBack();
        if ((int) ($error->errorInfo[1] ?? 0) === 1062) {
            return $jsonResponse($response, ['error' => 'A role with this name or ESCO occupation already exists.'], 409);
        }
        error_log((string) $error);
        return $jsonResponse($response, ['error' => 'The role could not be saved.'], 500);
    }
});

$app->patch('/job-roles/{id:\\d+}', function (Request $request, Response $response, array $args) use ($jsonResponse, $requestBody, $loadJobRole) {
    $body = $requestBody($request) ?? [];
    $name = trim((string) ($body['name'] ?? ''));
    if ($name === '') return $jsonResponse($response, ['error' => 'A role name is required.'], 400);

    $connection = (new db())->connect();
    $update = $connection->prepare('UPDATE job_role SET name = ? WHERE job_role_id = ? AND is_active = TRUE');
    try {
        $update->execute([$name, (int) $args['id']]);
    } catch (PDOException $error) {
        if ((int) ($error->errorInfo[1] ?? 0) === 1062) {
            return $jsonResponse($response, ['error' => 'A role with this name already exists.'], 409);
        }
        throw $error;
    }
    $role = $loadJobRole($connection, (int) $args['id']);
    return $role
        ? $jsonResponse($response, $role)
        : $jsonResponse($response, ['error' => 'Role not found.'], 404);
});

$app->put('/job-roles/{id:\\d+}/skills', function (Request $request, Response $response, array $args) use ($jsonResponse, $requestBody, $loadJobRole, $readSkillIds) {
    $body = $requestBody($request) ?? [];
    $skillIds = $readSkillIds($body['skills'] ?? null);
    if ($skillIds === null) return $jsonResponse($response, ['error' => 'A list of valid skill IDs is required.'], 400);

    $connection = (new db())->connect();
    $roleId = (int) $args['id'];
    try {
        $connection->beginTransaction();
        $roleCheck = $connection->prepare('SELECT job_role_id FROM job_role WHERE job_role_id = ? AND is_active = TRUE FOR UPDATE');
        $roleCheck->execute([$roleId]);
        if (!$roleCheck->fetchColumn()) {
            $connection->rollBack();
            return $jsonResponse($response, ['error' => 'Role not found.'], 404);
        }
        if ($skillIds !== []) {
            $placeholders = implode(',', array_fill(0, count($skillIds), '?'));
            $skillCheck = $connection->prepare("SELECT COUNT(*) FROM skill WHERE is_active = TRUE AND skill_id IN ($placeholders)");
            $skillCheck->execute($skillIds);
            if ((int) $skillCheck->fetchColumn() !== count($skillIds)) {
                $connection->rollBack();
                return $jsonResponse($response, ['error' => 'One or more selected skills do not exist or are inactive.'], 422);
            }
        }
        $delete = $connection->prepare('DELETE FROM job_role_skill WHERE job_role_id = ?');
        $delete->execute([$roleId]);
        $insert = $connection->prepare('INSERT INTO job_role_skill (job_role_id, skill_id) VALUES (?, ?)');
        foreach ($skillIds as $skillId) $insert->execute([$roleId, $skillId]);
        $role = $loadJobRole($connection, $roleId);
        $connection->commit();
        return $jsonResponse($response, $role);
    } catch (PDOException $error) {
        if ($connection->inTransaction()) $connection->rollBack();
        error_log((string) $error);
        return $jsonResponse($response, ['error' => 'The role skills could not be saved.'], 500);
    }
});

$app->get('/skills', fn (Request $request, Response $response) =>
    $registryResponse($response, fn (CertificateRegistry $registry) => $registry->skills()));

$app->post('/skills', fn (Request $request, Response $response) =>
    $registryResponse($response, fn (CertificateRegistry $registry) => $registry->saveSkill($requestBody($request)), 201));

$app->post('/skills/esco', fn (Request $request, Response $response) =>
    $registryResponse($response, fn (CertificateRegistry $registry) => $registry->saveSkill($requestBody($request), null, true)));

$app->patch('/skills/{id:\d+}', fn (Request $request, Response $response, array $args) =>
    $registryResponse($response, fn (CertificateRegistry $registry) => $registry->saveSkill($requestBody($request), $args['id'])));

//ENDPOINT FIRST NAME ALL
// ---------------------------------------------------------------------

$app->get('/first-names', function (Request $request, Response $response) {
    $names = (new db())->connect()
        ->query('SELECT first_name FROM employee')
        ->fetchAll(PDO::FETCH_COLUMN);

    $json = json_encode($names, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($json === false) {
        throw new RuntimeException(json_last_error_msg());
    }

    $response->getBody()->write($json);
    return $response;
});

// ---------------------------------------------------------------------

//ENDPOINT ALL EMPLOYEE INFO
// ---------------------------------------------------------------------
$app->get('/employees', function (Request $request, Response $response) {
    $names = (new db())->connect()
        ->query('SELECT * FROM employee')
        ->fetchAll(PDO::FETCH_ASSOC);

    $json = json_encode($names, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($json === false) {
        throw new RuntimeException(json_last_error_msg());
    }

    $response->getBody()->write($json);
    return $response;
});
// ---------------------------------------------------------------------

$app->post('/employees', function (Request $request, Response $response) use ($jsonResponse, $requestBody) {
    $body = $requestBody($request);
    if (!is_array($body)) {
        return $jsonResponse($response, ['error' => 'A JSON request body is required.'], 400);
    }

    $firstName = trim((string) ($body['first_name'] ?? ''));
    $middleName = trim((string) ($body['middle_name'] ?? ''));
    $lastName = trim((string) ($body['last_name'] ?? ''));
    $email = trim((string) ($body['email'] ?? ''));
    $country = trim((string) ($body['country'] ?? ''));
    $location = trim((string) ($body['location'] ?? ''));

    if ($firstName === '' || $lastName === '' || $country === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        return $jsonResponse($response, ['error' => 'Valid first name, last name, email, and country are required.'], 400);
    }

    $connection = (new db())->connect();
    $connection->beginTransaction();
    try {
        $temporaryNumber = 'NEW-' . bin2hex(random_bytes(16));
        $insert = $connection->prepare(
            'INSERT INTO employee (employee_number, first_name, middle_name, last_name, email, country, location)
             VALUES (?, ?, ?, ?, ?, ?, ?)'
        );
        $insert->execute([
            $temporaryNumber,
            $firstName,
            $middleName === '' ? null : $middleName,
            $lastName,
            $email,
            $country,
            $location === '' ? null : $location,
        ]);

        $employeeId = (int) $connection->lastInsertId();
        $employeeNumber = 'EMP' . str_pad((string) $employeeId, 3, '0', STR_PAD_LEFT);
        $update = $connection->prepare(
            'UPDATE employee SET employee_number = ? WHERE employee_id = ?'
        );
        $update->execute([$employeeNumber, $employeeId]);

        $select = $connection->prepare('SELECT * FROM employee WHERE employee_id = ?');
        $select->execute([$employeeId]);
        $employee = $select->fetch(PDO::FETCH_ASSOC);
        $connection->commit();

        return $jsonResponse($response, $employee, 201);
    } catch (Throwable $error) {
        if ($connection->inTransaction()) {
            $connection->rollBack();
        }
        throw $error;
    }
});

$app->patch('/employees/{id:\d+}', function (Request $request, Response $response, array $args) use ($jsonResponse, $requestBody) {
    $body = $requestBody($request);
    if (!is_array($body)) {
        return $jsonResponse($response, ['error' => 'A JSON request body is required.'], 400);
    }

    $firstName = trim((string) ($body['first_name'] ?? ''));
    $middleName = trim((string) ($body['middle_name'] ?? ''));
    $lastName = trim((string) ($body['last_name'] ?? ''));
    $email = trim((string) ($body['email'] ?? ''));
    $country = trim((string) ($body['country'] ?? ''));
    $location = trim((string) ($body['location'] ?? ''));

    if ($firstName === '' || $lastName === '' || $country === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        return $jsonResponse($response, ['error' => 'Valid first name, last name, email, and country are required.'], 400);
    }

    $connection = (new db())->connect();
    $employeeId = (int) $args['id'];
    $exists = $connection->prepare('SELECT employee_id FROM employee WHERE employee_id = ?');
    $exists->execute([$employeeId]);
    if (!$exists->fetchColumn()) {
        return $jsonResponse($response, ['error' => 'Employee not found.'], 404);
    }

    try {
        $update = $connection->prepare(
            'UPDATE employee
             SET first_name = ?, middle_name = ?, last_name = ?, email = ?, country = ?, location = ?
             WHERE employee_id = ?'
        );
        $update->execute([
            $firstName,
            $middleName === '' ? null : $middleName,
            $lastName,
            $email,
            $country,
            $location === '' ? null : $location,
            $employeeId,
        ]);
    } catch (PDOException $error) {
        if ((int) ($error->errorInfo[1] ?? 0) === 1062) {
            return $jsonResponse($response, ['error' => 'That email address is already assigned to another employee.'], 409);
        }
        throw $error;
    }

    $select = $connection->prepare('SELECT * FROM employee WHERE employee_id = ?');
    $select->execute([$employeeId]);
    return $jsonResponse($response, $select->fetch(PDO::FETCH_ASSOC));
});

$app->delete('/employees/{id:\d+}', function (Request $request, Response $response, $args) use ($jsonResponse) {
    $connection = (new db())->connect();
    $employeeId = (int) $args['id'];
    $connection->beginTransaction();

    try {
        $exists = $connection->prepare(
            'SELECT employee_id FROM employee WHERE employee_id = ? FOR UPDATE'
        );
        $exists->execute([$employeeId]);
        if ($exists->fetchColumn() === false) {
            $connection->rollBack();
            return $jsonResponse($response, ['error' => 'Employee not found.'], 404);
        }

        $deleteFiles = $connection->prepare(
            'DELETE FROM `file`
             WHERE employee_id = ?
                OR employee_certificate_id IN (
                    SELECT employee_certificate_id
                    FROM employee_certificate
                    WHERE employee_id = ?
                )'
        );
        $deleteFiles->execute([$employeeId, $employeeId]);

        foreach (['employee_certificate', 'training', 'employee_skill', 'employee_job_role'] as $table) {
            $deleteRelated = $connection->prepare("DELETE FROM `$table` WHERE employee_id = ?");
            $deleteRelated->execute([$employeeId]);
        }

        $deleteEmployee = $connection->prepare('DELETE FROM employee WHERE employee_id = ?');
        $deleteEmployee->execute([$employeeId]);
        $connection->commit();

        return $response->withStatus(204);
    } catch (Throwable $error) {
        if ($connection->inTransaction()) {
            $connection->rollBack();
        }
        throw $error;
    }
});

$app->post('/employees/{id:\d+}/job-roles', function (Request $request, Response $response, $args) use ($jsonResponse, $requestBody, $getEmployeeSkills) {
    $body = $requestBody($request);
    $roleId = is_array($body) ? filter_var($body['job_role_id'] ?? null, FILTER_VALIDATE_INT) : false;
    if ($roleId === false || $roleId < 1) {
        return $jsonResponse($response, ['error' => 'A valid job_role_id is required.'], 400);
    }

    $connection = (new db())->connect();
    $employeeId = (int) $args['id'];
    $exists = $connection->prepare(
        'SELECT
            (SELECT COUNT(*) FROM employee WHERE employee_id = ?) AS employee_exists,
            (SELECT COUNT(*) FROM job_role WHERE job_role_id = ? AND is_active = TRUE) AS role_exists'
    );
    $exists->execute([$employeeId, $roleId]);
    $result = $exists->fetch(PDO::FETCH_ASSOC);
    if ((int) $result['employee_exists'] === 0 || (int) $result['role_exists'] === 0) {
        return $jsonResponse($response, ['error' => 'Employee or active job role not found.'], 404);
    }

    $connection->beginTransaction();
    try {
        $link = $connection->prepare(
            'INSERT IGNORE INTO employee_job_role (employee_id, job_role_id, assigned_date)
             VALUES (?, ?, CURRENT_DATE)'
        );
        $link->execute([$employeeId, $roleId]);

        $copySkills = $connection->prepare(
            "INSERT IGNORE INTO employee_skill
                (employee_id, skill_id, skill_level, origin, assigned_date)
             SELECT ?, skill_id, 1, 'ROLE', CURRENT_DATE
             FROM job_role_skill
             WHERE job_role_id = ?"
        );
        $copySkills->execute([$employeeId, $roleId]);
        $connection->commit();
    } catch (Throwable $error) {
        if ($connection->inTransaction()) {
            $connection->rollBack();
        }
        throw $error;
    }

    return $jsonResponse($response, $getEmployeeSkills($connection, $employeeId));
});

$app->delete('/employees/{id:\\d+}/job-roles/{roleId:\\d+}', function (Request $request, Response $response, array $args) use ($jsonResponse) {
    $connection = (new db())->connect();
    $employeeId = (int) $args['id'];
    $roleId = (int) $args['roleId'];
    $connection->beginTransaction();

    try {
        $employeeQuery = $connection->prepare('SELECT employee_id FROM employee WHERE employee_id = ? FOR UPDATE');
        $employeeQuery->execute([$employeeId]);
        if ($employeeQuery->fetchColumn() === false) {
            $connection->rollBack();
            return $jsonResponse($response, ['error' => 'Employee not found.'], 404);
        }

        $delete = $connection->prepare(
            'DELETE FROM employee_job_role WHERE employee_id = ? AND job_role_id = ?'
        );
        $delete->execute([$employeeId, $roleId]);
        if ($delete->rowCount() === 0) {
            $connection->rollBack();
            return $jsonResponse($response, ['error' => 'This role is not assigned to the employee.'], 404);
        }

        // Keep employee skills intact: they may also be required by another
        // role or have been retained/edited by the employee independently.
        $connection->commit();
        return $response->withStatus(204);
    } catch (Throwable $error) {
        if ($connection->inTransaction()) $connection->rollBack();
        throw $error;
    }
});

$app->post('/employees/{id:\d+}/skills', function (Request $request, Response $response, $args) use ($jsonResponse, $requestBody, $getEmployeeSkills) {
    $body = $requestBody($request);
    $skillId = is_array($body) ? filter_var($body['skill_id'] ?? null, FILTER_VALIDATE_INT) : false;
    if ($skillId === false || $skillId < 1) {
        return $jsonResponse($response, ['error' => 'A valid skill_id is required.'], 400);
    }

    $connection = (new db())->connect();
    $employeeId = (int) $args['id'];
    $exists = $connection->prepare(
        'SELECT
            (SELECT COUNT(*) FROM employee WHERE employee_id = ?) AS employee_exists,
            (SELECT COUNT(*) FROM skill WHERE skill_id = ?) AS skill_exists'
    );
    $exists->execute([$employeeId, $skillId]);
    $result = $exists->fetch(PDO::FETCH_ASSOC);
    if ((int) $result['employee_exists'] === 0 || (int) $result['skill_exists'] === 0) {
        return $jsonResponse($response, ['error' => 'Employee or skill not found.'], 404);
    }

    $insert = $connection->prepare(
        "INSERT IGNORE INTO employee_skill
            (employee_id, skill_id, skill_level, origin, assigned_date)
         VALUES (?, ?, 1, 'MANUAL', CURRENT_DATE)"
    );
    $insert->execute([$employeeId, $skillId]);

    return $jsonResponse($response, $getEmployeeSkills($connection, $employeeId));
});

$app->patch('/employees/{id:\d+}/skills/{skillId:\d+}', function (Request $request, Response $response, array $args) use ($jsonResponse, $requestBody) {
    $body = $requestBody($request);
    $level = is_array($body) ? filter_var($body['skill_level'] ?? null, FILTER_VALIDATE_INT) : false;
    if ($level === false || $level < 1 || $level > 5) {
        return $jsonResponse($response, ['error' => 'skill_level must be an integer between 1 and 5.'], 400);
    }

    $connection = (new db())->connect();
    $employeeId = (int) $args['id'];
    $skillId = (int) $args['skillId'];
    $update = $connection->prepare(
        'UPDATE employee_skill SET skill_level = ? WHERE employee_id = ? AND skill_id = ?'
    );
    $update->execute([$level, $employeeId, $skillId]);

    if ($update->rowCount() === 0) {
        $exists = $connection->prepare(
            'SELECT 1 FROM employee_skill WHERE employee_id = ? AND skill_id = ?'
        );
        $exists->execute([$employeeId, $skillId]);
        if (!$exists->fetchColumn()) {
            return $jsonResponse($response, ['error' => 'This skill is not assigned to the employee.'], 404);
        }
    }

    return $jsonResponse($response, [
        'employee_id' => $employeeId,
        'skill_id' => $skillId,
        'skill_level' => $level,
    ]);
});

$app->delete('/employees/{id:\d+}/skills/{skillId:\d+}', function (Request $request, Response $response, $args) use ($jsonResponse) {
    $connection = (new db())->connect();
    $delete = $connection->prepare(
        'DELETE FROM employee_skill WHERE employee_id = ? AND skill_id = ?'
    );
    $delete->execute([(int) $args['id'], (int) $args['skillId']]);

    return $jsonResponse($response, ['deleted' => $delete->rowCount() > 0]);
});

//ENDPOINT ONE EMPLOYEE ALL INFO
// ---------------------------------------------------------------------
$app->get('/employees/{id:\d+}', function (Request $request, Response $response,$args = []) {
    $query = (new db())->connect()->prepare('SELECT * FROM employee WHERE employee_id = ?');
    $query->execute([$args['id']]);
    $names = $query->fetchAll(PDO::FETCH_ASSOC);

    $json = json_encode($names, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($json === false) {
        throw new RuntimeException(json_last_error_msg());
    }

    $response->getBody()->write($json);
    return $response;
});
// ---------------------------------------------------------------------

//ENDPOINT ALL CERTIFICATE INFO
// ---------------------------------------------------------------------
$app->get('/certificates/import/categories', function (Request $request, Response $response) use ($jsonResponse) {
    try {
        $import = new CertificateImport((new db())->connect());
        return $jsonResponse($response, ['categories' => $import->categories()]);
    } catch (Throwable $error) {
        error_log((string) $error);
        return $jsonResponse($response, ['message' => 'De certificaatcategorieën konden niet worden geladen.'], 500);
    }
});

$certificateImportRequest = static function (Request $request, Response $response, bool $commit) use ($jsonResponse, $requestBody) {
    try {
        $import = new CertificateImport((new db())->connect());
        $result = $commit ? $import->commit($requestBody($request)) : $import->preview($requestBody($request));
        return $jsonResponse($response, $result);
    } catch (CertificateImportException $error) {
        return $jsonResponse($response, ['message' => $error->getMessage()], $error->getCode());
    } catch (Throwable $error) {
        $databaseCode = $error instanceof PDOException ? (int) ($error->errorInfo[1] ?? 0) : 0;
        if ($databaseCode === 1205 || $databaseCode === 1213) {
            return $jsonResponse($response, [
                'message' => 'Het certificaatregister wordt tegelijk gewijzigd. Maak een nieuw importvoorbeeld en probeer opnieuw.',
            ], 409);
        }
        error_log((string) $error);
        $message = $commit ? 'De import is niet opgeslagen. Probeer het opnieuw.' : 'Het importvoorbeeld kon niet worden gemaakt.';
        return $jsonResponse($response, ['message' => $message], 500);
    }
};

$app->post('/certificates/import/preview', function (Request $request, Response $response) use ($certificateImportRequest) {
    return $certificateImportRequest($request, $response, false);
});

$app->post('/certificates/import', function (Request $request, Response $response) use ($certificateImportRequest) {
    return $certificateImportRequest($request, $response, true);
});

$app->get('/certificates', fn (Request $request, Response $response) =>
    $registryResponse($response, fn (CertificateRegistry $registry) => $registry->certificates()));

$app->post('/certificates', fn (Request $request, Response $response) =>
    $registryResponse($response, fn (CertificateRegistry $registry) => $registry->saveCertificate($requestBody($request)), 201));

$app->patch('/certificates/{id:\d+}', fn (Request $request, Response $response, array $args) =>
    $registryResponse($response, fn (CertificateRegistry $registry) => $registry->saveCertificate($requestBody($request), $args['id'])));

$app->delete('/certificates/{id:\d+}', fn (Request $request, Response $response, array $args) =>
    $registryResponse($response, fn (CertificateRegistry $registry) => $registry->deleteCertificate($args['id'])));
// ---------------------------------------------------------------------

//ENDPOINT CERTIFICATE INFO
// ---------------------------------------------------------------------
$app->get('/certificates/{name}', fn (Request $request, Response $response, array $args) =>
    $registryResponse($response, fn (CertificateRegistry $registry) => $registry->certificates($args['name'])));
// ---------------------------------------------------------------------

//ENDPOINT ALL EMPLOYEE CERTIFICATE INFO
// ---------------------------------------------------------------------
$app->get('/employee_certificates', fn (Request $request, Response $response) =>
    $registryResponse($response, fn (CertificateRegistry $registry) => $registry->awards()));

$app->post('/employee_certificates', fn (Request $request, Response $response) =>
    $registryResponse($response, fn (CertificateRegistry $registry) => $registry->saveAward($requestBody($request)), 201));
// ---------------------------------------------------------------------

//ENDPOINT SPECIFIC EMPLOYEE CERTIFICATE INFO
// ---------------------------------------------------------------------
$app->get('/employee_certificates/{id:\d+}', fn (Request $request, Response $response, array $args) =>
    $registryResponse($response, fn (CertificateRegistry $registry) => $registry->awards($args['id'])));

$app->patch('/employee_certificates/{id:\d+}', fn (Request $request, Response $response, array $args) =>
    $registryResponse($response, fn (CertificateRegistry $registry) => $registry->saveAward($requestBody($request), $args['id'])));
// ---------------------------------------------------------------------

//ENDPOINT ALL EMPLOYEE TRAINING INFO
// ---------------------------------------------------------------------
$app->get('/employee_training', function (Request $request, Response $response) {
    $names = (new db())->connect()
        ->query('SELECT * FROM training')
        ->fetchAll(PDO::FETCH_ASSOC);

    $json = json_encode($names, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($json === false) {
        throw new RuntimeException(json_last_error_msg());
    }

    $response->getBody()->write($json);
    return $response;
});
// ---------------------------------------------------------------------

//ENDPOINT SPECIFIC EMPLOYEE TRAINING INFO
// ---------------------------------------------------------------------
$app->get('/employee_training/{id:\d+}', function (Request $request, Response $response,$args = []) {
    $query = (new db())->connect()->prepare('SELECT * FROM training WHERE employee_id = ?');
    $query->execute([$args['id']]);
    $names = $query->fetchAll(PDO::FETCH_ASSOC);

    $json = json_encode($names, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($json === false) {
        throw new RuntimeException(json_last_error_msg());
    }

    $response->getBody()->write($json);
    return $response;
});
// ---------------------------------------------------------------------

//ENDPOINT ALL EMPLOYEE SKILL INFO
// ---------------------------------------------------------------------
$app->get('/employee_skills', function (Request $request, Response $response) {
    $names = (new db())->connect()
        ->query('SELECT * FROM employee_skill')
        ->fetchAll(PDO::FETCH_ASSOC);

    $json = json_encode($names, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($json === false) {
        throw new RuntimeException(json_last_error_msg());
    }

    $response->getBody()->write($json);
    return $response;
});
// ---------------------------------------------------------------------

//ENDPOINT SPECIFIC EMPLOYEE SKILL INFO
// ---------------------------------------------------------------------
$app->get('/employee_skills/{id:\d+}', function (Request $request, Response $response,$args = []) {
    $query = (new db())->connect()->prepare('SELECT * FROM employee_skill WHERE employee_id = ?');
    $query->execute([$args['id']]);
    $names = $query->fetchAll(PDO::FETCH_ASSOC);

    $json = json_encode($names, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($json === false) {
        throw new RuntimeException(json_last_error_msg());
    }

    $response->getBody()->write($json);
    return $response;
});
// ---------------------------------------------------------------------

//ENDPOINT ALL EMPLOYEE FILE INFO
// ---------------------------------------------------------------------
$app->get('/employee_files', function (Request $request, Response $response) {
    $names = (new db())->connect()
        ->query('SELECT * FROM `file`')
        ->fetchAll(PDO::FETCH_ASSOC);

    $json = json_encode($names, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($json === false) {
        throw new RuntimeException(json_last_error_msg());
    }

    $response->getBody()->write($json);
    return $response;
});
// ---------------------------------------------------------------------

//ENDPOINT SPECIFIC EMPLOYEE FILE INFO
// ---------------------------------------------------------------------
$app->get('/employee_files/{id:\d+}', function (Request $request, Response $response,$args = []) {
    $query = (new db())->connect()->prepare('SELECT * FROM `file` WHERE employee_id = ?');
    $query->execute([$args['id']]);
    $names = $query->fetchAll(PDO::FETCH_ASSOC);

    $json = json_encode($names, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($json === false) {
        throw new RuntimeException(json_last_error_msg());
    }

    $response->getBody()->write($json);
    return $response;
});
// ---------------------------------------------------------------------

$app->get('/{routes:.+}', function ($request, $response) {
    $response->getBody()->write(json_encode(['error' => 'Not found'], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    return $response->withStatus(404);
});



$app->add(function (Request $request, RequestHandler $handler) {
    $response = $handler->handle($request);
    return $response->hasHeader('Content-Type')
        ? $response
        : $response->withHeader('Content-Type', 'application/json');
});



$app->run();

//voor json cache

} catch (\Throwable $e) {
    header('HTTP/1.1 500 Internal Server Error');
    header('Content-Type: application/json; charset=UTF-8');
    Echo json_encode([
        'error' => $e->getMessage(),
        'file' => $e->getFile(),
        'line' => $e->getLine(),
        'trace' => $e->getTrace()
        ], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
}
