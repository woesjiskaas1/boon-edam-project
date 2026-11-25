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

try {

$app = AppFactory::create();
$app->addBodyParsingMiddleware();

$jsonResponse = static function (Response $response, $data, int $status = 200) {
    $json = json_encode($data);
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

$getSkill = static function (PDO $connection, int $skillId) {
    $query = $connection->prepare(
        'SELECT skill_id, name, description, is_active, category, esco_id, esco_title
         FROM skill
         WHERE skill_id = ?'
    );
    $query->execute([$skillId]);
    return $query->fetch(PDO::FETCH_ASSOC);
};

$getJobRole = static function (PDO $connection, int $roleId) {
    $query = $connection->prepare(
        'SELECT job_role_id, name, description, esco_uri, esco_code, esco_title
         FROM job_role
         WHERE job_role_id = ?'
    );
    $query->execute([$roleId]);
    $role = $query->fetch(PDO::FETCH_ASSOC);
    if (!$role) {
        return null;
    }

    $skillsQuery = $connection->prepare(
        'SELECT s.skill_id, s.name
         FROM job_role_skill rs
         JOIN skill s ON s.skill_id = rs.skill_id
         WHERE rs.job_role_id = ? AND s.is_active = TRUE
         ORDER BY s.name'
    );
    $skillsQuery->execute([$roleId]);
    $role['skills'] = $skillsQuery->fetchAll(PDO::FETCH_ASSOC);
    return $role;
};

$getCertificateType = static function (PDO $connection, int $certificateTypeId) {
    $query = $connection->prepare(
        'SELECT certificate_type_id, name, description, category, validity_period_months, is_active
         FROM certificate_type
         WHERE certificate_type_id = ?'
    );
    $query->execute([$certificateTypeId]);
    return $query->fetch(PDO::FETCH_ASSOC);
};

$validateIdList = static function ($ids) {
    if (!is_array($ids)) {
        return false;
    }

    $validatedIds = [];
    foreach ($ids as $id) {
        $validatedId = filter_var($id, FILTER_VALIDATE_INT);
        if ($validatedId === false || $validatedId < 1) {
            return false;
        }
        $validatedIds[] = (int) $validatedId;
    }

    return array_values(array_unique($validatedIds));
};

// Show the test page at /public/.
$app->get('/', function (Request $request, Response $response) {
    $response->getBody()->write(json_encode(['name' => "unknown"]));
    return $response;
});

//ENDPOINT NAME
// ---------------------------------------------------------------------
$app->get('/name/{userInput}', function (Request $request, Response $response, $args) {
    $userName = $args['userInput'];
    $response->getBody()->write(json_encode(['name' => $userName]));
    return $response;
});
// ---------------------------------------------------------------------


//EMPLOYEE JOB ROLES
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
// ---------------------------------------------------------------------


//EMPLOYEE SKILLS
// ---------------------------------------------------------------------
$app->get('/employee-skills', function (Request $request, Response $response) use ($jsonResponse) {
    $rows = (new db())->connect()->query(
        'SELECT es.employee_id, es.skill_id, s.name
         FROM employee_skill es
         JOIN skill s ON s.skill_id = es.skill_id
         ORDER BY es.employee_id, s.name'
    )->fetchAll(PDO::FETCH_ASSOC);

    return $jsonResponse($response, $rows);
});
// ---------------------------------------------------------------------

// JOB ROLES
// ---------------------------------------------------------------------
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
        WHERE rs.job_role_id = ? AND s.is_active = TRUE
         ORDER BY s.name'
    );

    foreach ($roles as &$role) {
        $skillsQuery->execute([$role['job_role_id']]);
        $role['skills'] = $skillsQuery->fetchAll(PDO::FETCH_ASSOC);
    }
    unset($role);

    return $jsonResponse($response, $roles);
});
// ---------------------------------------------------------------------

//ENDPOINT NEW JOB ROLES
// ---------------------------------------------------------------------
$app->post('/job-roles', function (Request $request, Response $response) use ($jsonResponse, $requestBody, $validateIdList, $getJobRole) {
    $body = $requestBody($request);
    if (!is_array($body)) {
        return $jsonResponse($response, ['error' => 'A JSON request body is required.'], 400);
    }

    if (!isset($body['name']) || !is_string($body['name'])) {
        return $jsonResponse($response, ['error' => 'A role name is required.'], 400);
    }
    $name = trim($body['name']);
    if ($name === '' || strlen($name) > 150) {
        return $jsonResponse($response, ['error' => 'The role name must contain 1 to 150 characters.'], 400);
    }
    $description = $body['description'] ?? null;
    if ($description !== null && !is_string($description)) {
        return $jsonResponse($response, ['error' => 'The role description must be text or null.'], 400);
    }
    $description = $description === null ? null : trim($description);

    $skillIds = $validateIdList($body['skills'] ?? null);
    if ($skillIds === false) {
        return $jsonResponse($response, ['error' => 'skills must be a list of positive skill IDs.'], 400);
    }

    $escoValues = [];
    foreach (['esco_uri' => 255, 'esco_code' => 20, 'esco_title' => 255] as $field => $maxLength) {
        $value = $body[$field] ?? null;
        if ($value !== null && !is_string($value)) {
            return $jsonResponse($response, ['error' => "$field must be text or null."], 400);
        }
        $value = $value === null ? null : trim($value);
        if ($value === '') {
            $value = null;
        }
        if ($value !== null && strlen($value) > $maxLength) {
            return $jsonResponse($response, ['error' => "$field cannot exceed $maxLength characters."], 400);
        }
        $escoValues[$field] = $value;
    }

    $connection = (new db())->connect();
    $activeSkillQuery = $connection->prepare(
        'SELECT COUNT(*) FROM skill WHERE skill_id = ? AND is_active = TRUE'
    );
    foreach ($skillIds as $skillId) {
        $activeSkillQuery->execute([$skillId]);
        if ((int) $activeSkillQuery->fetchColumn() === 0) {
            return $jsonResponse($response, ['error' => 'A selected skill was not found or is inactive.'], 400);
        }
    }

    $connection->beginTransaction();
    try {
        $insertRole = $connection->prepare(
            'INSERT INTO job_role (name, description, is_active, esco_uri, esco_code, esco_title)
             VALUES (?, ?, TRUE, ?, ?, ?)'
        );
        $insertRole->execute([
            $name,
            $description === '' ? null : $description,
            $escoValues['esco_uri'],
            $escoValues['esco_code'],
            $escoValues['esco_title'],
        ]);
        $roleId = (int) $connection->lastInsertId();

        $linkSkill = $connection->prepare(
            'INSERT INTO job_role_skill (job_role_id, skill_id) VALUES (?, ?)'
        );
        foreach ($skillIds as $skillId) {
            $linkSkill->execute([$roleId, $skillId]);
        }
        $connection->commit();
    } catch (PDOException $error) {
        if ($connection->inTransaction()) {
            $connection->rollBack();
        }
        if ($error->getCode() === '23000') {
            return $jsonResponse($response, ['error' => 'A role with this name or ESCO URI already exists.'], 409);
        }
        throw $error;
    } catch (Throwable $error) {
        if ($connection->inTransaction()) {
            $connection->rollBack();
        }
        throw $error;
    }

    return $jsonResponse($response, $getJobRole($connection, $roleId), 201);
});
// ---------------------------------------------------------------------

//ENDPOINT JOB ROLE NAME
// ---------------------------------------------------------------------
$app->patch('/job-roles/{id:\d+}', function (Request $request, Response $response, $args) use ($jsonResponse, $requestBody, $getJobRole) {
    $body = $requestBody($request);
    if (!is_array($body) || !isset($body['name']) || !is_string($body['name'])) {
        return $jsonResponse($response, ['error' => 'A non-empty role name is required.'], 400);
    }
    $name = trim($body['name']);
    if ($name === '' || strlen($name) > 150) {
        return $jsonResponse($response, ['error' => 'The role name must contain 1 to 150 characters.'], 400);
    }

    $connection = (new db())->connect();
    try {
        $update = $connection->prepare('UPDATE job_role SET name = ? WHERE job_role_id = ?');
        $update->execute([$name, (int) $args['id']]);
    } catch (PDOException $error) {
        if ($error->getCode() === '23000') {
            return $jsonResponse($response, ['error' => 'A role with this name already exists.'], 409);
        }
        throw $error;
    }

    $role = $getJobRole($connection, (int) $args['id']);
    if (!$role) {
        return $jsonResponse($response, ['error' => 'Job role not found.'], 404);
    }
    return $jsonResponse($response, $role);
});
// ---------------------------------------------------------------------

//ENDPOINT REPLACE JOB ROLE SKILLS
// ---------------------------------------------------------------------
$app->put('/job-roles/{id:\d+}/skills', function (Request $request, Response $response, $args) use ($jsonResponse, $requestBody, $getJobRole, $validateIdList) {
    $body = $requestBody($request);
    $skillIds = is_array($body) ? $validateIdList($body['skills'] ?? null) : false;
    if ($skillIds === false) {
        return $jsonResponse($response, ['error' => 'skills must be a list of positive skill IDs.'], 400);
    }

    $connection = (new db())->connect();
    $roleId = (int) $args['id'];
    if (!$getJobRole($connection, $roleId)) {
        return $jsonResponse($response, ['error' => 'Job role not found.'], 404);
    }
    $activeSkillQuery = $connection->prepare(
        'SELECT COUNT(*) FROM skill WHERE skill_id = ? AND is_active = TRUE'
    );
    foreach ($skillIds as $skillId) {
        $activeSkillQuery->execute([$skillId]);
        if ((int) $activeSkillQuery->fetchColumn() === 0) {
            return $jsonResponse($response, ['error' => 'A selected skill was not found or is inactive.'], 400);
        }
    }

    $connection->beginTransaction();
    try {
        $delete = $connection->prepare('DELETE FROM job_role_skill WHERE job_role_id = ?');
        $delete->execute([$roleId]);
        $insert = $connection->prepare(
            'INSERT INTO job_role_skill (job_role_id, skill_id) VALUES (?, ?)'
        );
        foreach ($skillIds as $skillId) {
            $insert->execute([$roleId, $skillId]);
        }
        $connection->commit();
    } catch (Throwable $error) {
        if ($connection->inTransaction()) {
            $connection->rollBack();
        }
        throw $error;
    }

    return $jsonResponse($response, $getJobRole($connection, $roleId));
});
// ---------------------------------------------------------------------

//ENDPOINT SKILLS ALL
// ---------------------------------------------------------------------
$app->get('/skills', function (Request $request, Response $response) use ($jsonResponse) {
    $skills = (new db())->connect()->query(
        'SELECT skill_id, name, category, esco_id, esco_title
         FROM skill
         WHERE is_active = TRUE
         ORDER BY name'
    )->fetchAll(PDO::FETCH_ASSOC);

    return $jsonResponse($response, $skills);
});
// ---------------------------------------------------------------------


//ENDPOINT SKILLS NEW
// ---------------------------------------------------------------------
$app->post('/skills', function (Request $request, Response $response) use ($jsonResponse, $requestBody, $getSkill) {
    $body = $requestBody($request);
    if (!is_array($body) || !isset($body['name']) || !is_string($body['name'])) {
        return $jsonResponse($response, ['error' => 'A skill name is required.'], 400);
    }
    $name = trim($body['name']);
    $category = $body['category'] ?? null;
    if ($name === '' || strlen($name) > 255) {
        return $jsonResponse($response, ['error' => 'The skill name must contain 1 to 255 characters.'], 400);
    }
    if ($category !== null && (!is_string($category) || strlen(trim($category)) > 150)) {
        return $jsonResponse($response, ['error' => 'category must be text of at most 150 characters or null.'], 400);
    }
    $category = $category === null ? null : trim($category);

    $connection = (new db())->connect();
    $findSkill = $connection->prepare('SELECT skill_id, name, is_active FROM skill WHERE name = ?');
    $findSkill->execute([$name]);
    $existingSkill = $findSkill->fetch(PDO::FETCH_ASSOC);
    if ($existingSkill) {
        if (!(bool) $existingSkill['is_active']) {
            $activate = $connection->prepare(
                'UPDATE skill SET is_active = TRUE, category = ? WHERE skill_id = ?'
            );
            $activate->execute([$category, $existingSkill['skill_id']]);
            return $jsonResponse($response, $getSkill($connection, (int) $existingSkill['skill_id']));
        }
        return $jsonResponse($response, ['error' => 'A skill with this name already exists.'], 409);
    }

    try {
        $insert = $connection->prepare(
            'INSERT INTO skill (name, category, is_active) VALUES (?, ?, TRUE)'
        );
        $insert->execute([$name, $category]);
    } catch (PDOException $error) {
        if ($error->getCode() === '23000') {
            return $jsonResponse($response, ['error' => 'A skill with this name already exists.'], 409);
        }
        throw $error;
    }

    return $jsonResponse($response, $getSkill($connection, (int) $connection->lastInsertId()), 201);
});
// ---------------------------------------------------------------------

//ENDPOINT SKILLS ESCO
// ---------------------------------------------------------------------
$app->post('/skills/esco', function (Request $request, Response $response) use ($jsonResponse, $requestBody, $getSkill) {
    $body = $requestBody($request);
    if (!is_array($body)) {
        return $jsonResponse($response, ['error' => 'A JSON request body is required.'], 400);
    }
    foreach (['name', 'esco_id', 'esco_title'] as $field) {
        if (!isset($body[$field]) || !is_string($body[$field]) || trim($body[$field]) === '') {
            return $jsonResponse($response, ['error' => "$field is required."], 400);
        }
    }

    $name = trim($body['name']);
    $escoId = trim($body['esco_id']);
    $escoTitle = trim($body['esco_title']);
    if (strlen($name) > 255 || strlen($escoId) > 255 || strlen($escoTitle) > 255) {
        return $jsonResponse($response, ['error' => 'Skill and ESCO values cannot exceed 255 characters.'], 400);
    }

    $connection = (new db())->connect();
    $find = $connection->prepare('SELECT skill_id FROM skill WHERE esco_id = ?');
    $find->execute([$escoId]);
    $existingId = $find->fetchColumn();
    if ($existingId !== false) {
        return $jsonResponse($response, $getSkill($connection, (int) $existingId));
    }

    try {
        $insert = $connection->prepare(
            'INSERT INTO skill (name, esco_id, esco_title, is_active) VALUES (?, ?, ?, TRUE)'
        );
        $insert->execute([$name, $escoId, $escoTitle]);
    } catch (PDOException $error) {
        if ($error->getCode() === '23000') {
            $find->execute([$escoId]);
            $existingId = $find->fetchColumn();
            if ($existingId !== false) {
                return $jsonResponse($response, $getSkill($connection, (int) $existingId));
            }
            return $jsonResponse($response, ['error' => 'A skill with this name already exists.'], 409);
        }
        throw $error;
    }

    return $jsonResponse($response, $getSkill($connection, (int) $connection->lastInsertId()), 201);
});
// ---------------------------------------------------------------------

//ENDPOINT SKILLS ID
// ---------------------------------------------------------------------
$app->patch('/skills/{id:\d+}', function (Request $request, Response $response, $args) use ($jsonResponse, $requestBody, $getSkill) {
    $body = $requestBody($request);
    if (!is_array($body)) {
        return $jsonResponse($response, ['error' => 'A JSON request body is required.'], 400);
    }

    $updates = [];
    $values = [];
    if (array_key_exists('name', $body)) {
        if (!is_string($body['name'])) {
            return $jsonResponse($response, ['error' => 'A skill name must be text.'], 400);
        }
        $name = trim($body['name']);
        if ($name === '' || strlen($name) > 255) {
            return $jsonResponse($response, ['error' => 'The skill name must contain 1 to 255 characters.'], 400);
        }
        $updates[] = 'name = ?';
        $values[] = $name;
    }
    if (array_key_exists('category', $body)) {
        if ($body['category'] !== null && (!is_string($body['category']) || strlen(trim($body['category'])) > 150)) {
            return $jsonResponse($response, ['error' => 'category must be text of at most 150 characters or null.'], 400);
        }
        $updates[] = 'category = ?';
        $values[] = $body['category'] === null ? null : trim($body['category']);
    }
    if (array_key_exists('is_active', $body)) {
        if (!is_bool($body['is_active'])) {
            return $jsonResponse($response, ['error' => 'is_active must be a boolean.'], 400);
        }
        $updates[] = 'is_active = ?';
        $values[] = $body['is_active'] ? 1 : 0;
    }
    if ($updates === []) {
        return $jsonResponse($response, ['error' => 'At least one skill field must be provided.'], 400);
    }

    $connection = (new db())->connect();
    $values[] = (int) $args['id'];
    try {
        $update = $connection->prepare(
            'UPDATE skill SET ' . implode(', ', $updates) . ' WHERE skill_id = ?'
        );
        $update->execute($values);
    } catch (PDOException $error) {
        if ($error->getCode() === '23000') {
            return $jsonResponse($response, ['error' => 'A skill with this name already exists.'], 409);
        }
        throw $error;
    }

    $skill = $getSkill($connection, (int) $args['id']);
    if (!$skill) {
        return $jsonResponse($response, ['error' => 'Skill not found.'], 404);
    }

    return $jsonResponse($response, $skill);
});
// ---------------------------------------------------------------------

//ENDPOINT FIRST NAME ALL
// ---------------------------------------------------------------------

$app->get('/first-names', function (Request $request, Response $response) {
    $names = (new db())->connect()
        ->query('SELECT first_name FROM employee')
        ->fetchAll(PDO::FETCH_COLUMN);

    $json = json_encode($names);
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

    $json = json_encode($names);
    if ($json === false) {
        throw new RuntimeException(json_last_error_msg());
    }

    $response->getBody()->write($json);
    return $response;
});
// ---------------------------------------------------------------------


//ENDPOINT NEW EMPLOYEE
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
// ---------------------------------------------------------------------

//ENDPOINT ONE EMPLOYEE ALL INFO REGARDING SKILLS
// ---------------------------------------------------------------------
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
             SELECT ?, job_role_skill.skill_id, 1, 'ROLE', CURRENT_DATE
             FROM job_role_skill
             JOIN skill s ON s.skill_id = job_role_skill.skill_id
             WHERE job_role_skill.job_role_id = ? AND s.is_active = TRUE"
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
// ---------------------------------------------------------------------

//ENDPOINT DELETE EMPLOYEE JOB ROLE
// ---------------------------------------------------------------------
$app->delete('/employees/{id:\d+}/job-roles/{roleId:\d+}', function (Request $request, Response $response, $args) {
    $connection = (new db())->connect();
    $delete = $connection->prepare(
        'DELETE FROM employee_job_role WHERE employee_id = ? AND job_role_id = ?'
    );
    $delete->execute([(int) $args['id'], (int) $args['roleId']]);
    return $response->withStatus(204);
});
// ---------------------------------------------------------------------

//ENDPOINT ALL EMPLOYEE ALL INFO REGARDING SKILLS
// ---------------------------------------------------------------------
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
// ---------------------------------------------------------------------

//ENDPOINT ONE EMPLOYEE ALL INFO REGARDING SKILLS
// ---------------------------------------------------------------------
$app->delete('/employees/{id:\d+}/skills/{skillId:\d+}', function (Request $request, Response $response, $args) use ($jsonResponse) {
    $connection = (new db())->connect();
    $delete = $connection->prepare(
        'DELETE FROM employee_skill WHERE employee_id = ? AND skill_id = ?'
    );
    $delete->execute([(int) $args['id'], (int) $args['skillId']]);

    return $jsonResponse($response, ['deleted' => $delete->rowCount() > 0]);
});
// ---------------------------------------------------------------------

//ENDPOINT ONE EMPLOYEE ALL INFO
// ---------------------------------------------------------------------
$app->get('/employees/{id:\d+}', function (Request $request, Response $response,$args = []) {
    $query = (new db())->connect()->prepare('SELECT * FROM employee WHERE employee_id = ?');
    $query->execute([$args['id']]);
    $names = $query->fetchAll(PDO::FETCH_ASSOC);

    $json = json_encode($names);
    if ($json === false) {
        throw new RuntimeException(json_last_error_msg());
    }

    $response->getBody()->write($json);
    return $response;
});
// ---------------------------------------------------------------------

//ENDPOINT ALL CERTIFICATE INFO
// ---------------------------------------------------------------------
$app->get('/certificates', function (Request $request, Response $response) {
    $names = (new db())->connect()
        ->query(
            'SELECT certificate_type_id, name, description, validity_period_months, category, is_active
             FROM certificate_type'
        )
        ->fetchAll(PDO::FETCH_ASSOC);

    $json = json_encode($names);
    if ($json === false) {
        throw new RuntimeException(json_last_error_msg());
    }

    $response->getBody()->write($json);
    return $response;
});
// ---------------------------------------------------------------------

//ENDPOINT NEW CERTIFICATE TYPE
// ---------------------------------------------------------------------
$app->post('/certificates', function (Request $request, Response $response) use ($jsonResponse, $requestBody, $getCertificateType) {
    $body = $requestBody($request);
    if (!is_array($body) || !isset($body['name']) || !is_string($body['name'])) {
        return $jsonResponse($response, ['error' => 'A certificate name is required.'], 400);
    }

    $name = trim($body['name']);
    $description = $body['description'] ?? null;
    $category = $body['category'] ?? null;
    $validityPeriod = $body['validity_period_months'] ?? null;
    $isActive = $body['is_active'] ?? true;
    if ($name === '' || strlen($name) > 255) {
        return $jsonResponse($response, ['error' => 'The certificate name must contain 1 to 255 characters.'], 400);
    }
    if ($description !== null && !is_string($description)) {
        return $jsonResponse($response, ['error' => 'description must be text or null.'], 400);
    }
    if ($category !== null && (!is_string($category) || strlen(trim($category)) > 150)) {
        return $jsonResponse($response, ['error' => 'category must be text of at most 150 characters or null.'], 400);
    }
    if ($validityPeriod !== null && (filter_var($validityPeriod, FILTER_VALIDATE_INT) === false || (int) $validityPeriod < 0)) {
        return $jsonResponse($response, ['error' => 'validity_period_months must be a non-negative integer or null.'], 400);
    }
    if (!is_bool($isActive)) {
        return $jsonResponse($response, ['error' => 'is_active must be a boolean.'], 400);
    }

    $connection = (new db())->connect();
    try {
        $insert = $connection->prepare(
            'INSERT INTO certificate_type (name, description, category, validity_period_months, is_active)
             VALUES (?, ?, ?, ?, ?)'
        );
        $insert->execute([
            $name,
            $description,
            $category === null ? null : trim($category),
            $validityPeriod === null ? null : (int) $validityPeriod,
            $isActive ? 1 : 0,
        ]);
    } catch (PDOException $error) {
        if ($error->getCode() === '23000') {
            return $jsonResponse($response, ['error' => 'A certificate with this name already exists.'], 409);
        }
        throw $error;
    }

    return $jsonResponse($response, $getCertificateType($connection, (int) $connection->lastInsertId()), 201);
});
// ---------------------------------------------------------------------

//ENDPOINT UPDATE CERTIFICATE TYPE
// ---------------------------------------------------------------------
$app->patch('/certificates/{id:\d+}', function (Request $request, Response $response, $args) use ($jsonResponse, $requestBody, $getCertificateType) {
    $body = $requestBody($request);
    if (!is_array($body)) {
        return $jsonResponse($response, ['error' => 'A JSON request body is required.'], 400);
    }

    $updates = [];
    $values = [];
    if (array_key_exists('name', $body)) {
        if (!is_string($body['name']) || trim($body['name']) === '' || strlen(trim($body['name'])) > 255) {
            return $jsonResponse($response, ['error' => 'The certificate name must contain 1 to 255 characters.'], 400);
        }
        $updates[] = 'name = ?';
        $values[] = trim($body['name']);
    }
    if (array_key_exists('description', $body)) {
        if ($body['description'] !== null && !is_string($body['description'])) {
            return $jsonResponse($response, ['error' => 'description must be text or null.'], 400);
        }
        $updates[] = 'description = ?';
        $values[] = $body['description'];
    }
    if (array_key_exists('category', $body)) {
        if ($body['category'] !== null && (!is_string($body['category']) || strlen(trim($body['category'])) > 150)) {
            return $jsonResponse($response, ['error' => 'category must be text of at most 150 characters or null.'], 400);
        }
        $updates[] = 'category = ?';
        $values[] = $body['category'] === null ? null : trim($body['category']);
    }
    if (array_key_exists('validity_period_months', $body)) {
        $validityPeriod = $body['validity_period_months'];
        if ($validityPeriod !== null && (filter_var($validityPeriod, FILTER_VALIDATE_INT) === false || (int) $validityPeriod < 0)) {
            return $jsonResponse($response, ['error' => 'validity_period_months must be a non-negative integer or null.'], 400);
        }
        $updates[] = 'validity_period_months = ?';
        $values[] = $validityPeriod === null ? null : (int) $validityPeriod;
    }
    if (array_key_exists('is_active', $body)) {
        if (!is_bool($body['is_active'])) {
            return $jsonResponse($response, ['error' => 'is_active must be a boolean.'], 400);
        }
        $updates[] = 'is_active = ?';
        $values[] = $body['is_active'] ? 1 : 0;
    }
    if ($updates === []) {
        return $jsonResponse($response, ['error' => 'At least one certificate field must be provided.'], 400);
    }

    $connection = (new db())->connect();
    $values[] = (int) $args['id'];
    try {
        $update = $connection->prepare(
            'UPDATE certificate_type SET ' . implode(', ', $updates) . ' WHERE certificate_type_id = ?'
        );
        $update->execute($values);
    } catch (PDOException $error) {
        if ($error->getCode() === '23000') {
            return $jsonResponse($response, ['error' => 'A certificate with this name already exists.'], 409);
        }
        throw $error;
    }

    $certificateType = $getCertificateType($connection, (int) $args['id']);
    if (!$certificateType) {
        return $jsonResponse($response, ['error' => 'Certificate type not found.'], 404);
    }
    return $jsonResponse($response, $certificateType);
});
// ---------------------------------------------------------------------

//ENDPOINT CERTIFICATE INFO
// ---------------------------------------------------------------------
$app->get('/certificates/{name}', function (Request $request, Response $response, $args) {
    $query = (new db())->connect()->prepare('SELECT * FROM certificate_type WHERE name = ?');
    $query->execute([$args['name']]);
    $names = $query->fetchAll(PDO::FETCH_ASSOC);

    $json = json_encode($names);
    if ($json === false) {
        throw new RuntimeException(json_last_error_msg());
    }

    $response->getBody()->write($json);
    return $response;
});
// ---------------------------------------------------------------------

//ENDPOINT ALL COUNTRIES
// ---------------------------------------------------------------------
$app->get('/countries', function (Request $request, Response $response) use ($jsonResponse) {
    $countries = (new db())->connect()
        ->query('SELECT country_id, name, code FROM country ORDER BY name')
        ->fetchAll(PDO::FETCH_ASSOC);
    return $jsonResponse($response, $countries);
});
// ---------------------------------------------------------------------

//ENDPOINT NEW COUNTRY
// ---------------------------------------------------------------------
$app->post('/countries', function (Request $request, Response $response) use ($jsonResponse, $requestBody) {
    $body = $requestBody($request);
    if (!is_array($body) || !isset($body['name']) || !is_string($body['name'])) {
        return $jsonResponse($response, ['error' => 'A country name is required.'], 400);
    }
    $name = trim($body['name']);
    $code = $body['code'] ?? null;
    if ($name === '' || strlen($name) > 255) {
        return $jsonResponse($response, ['error' => 'The country name must contain 1 to 255 characters.'], 400);
    }
    if (!is_string($code) || !preg_match('/^[A-Za-z]{2}$/D', $code)) {
        return $jsonResponse($response, ['error' => 'code must contain exactly two letters.'], 400);
    }

    $connection = (new db())->connect();
    try {
        $insert = $connection->prepare('INSERT INTO country (name, code) VALUES (?, ?)');
        $insert->execute([$name, strtoupper($code)]);
    } catch (PDOException $error) {
        if ($error->getCode() === '23000') {
            return $jsonResponse($response, ['error' => 'A country with this name already exists.'], 409);
        }
        throw $error;
    }

    $query = $connection->prepare('SELECT country_id, name, code FROM country WHERE country_id = ?');
    $query->execute([(int) $connection->lastInsertId()]);
    return $jsonResponse($response, $query->fetch(PDO::FETCH_ASSOC), 201);
});
// ---------------------------------------------------------------------

//ENDPOINT DELETE COUNTRY
// ---------------------------------------------------------------------
$app->delete('/countries/{id:\d+}', function (Request $request, Response $response, $args) use ($jsonResponse) {
    $connection = (new db())->connect();
    $countryId = (int) $args['id'];
    $exists = $connection->prepare('SELECT COUNT(*) FROM country WHERE country_id = ?');
    $exists->execute([$countryId]);
    if ((int) $exists->fetchColumn() === 0) {
        return $jsonResponse($response, ['error' => 'Country not found.'], 404);
    }
    $locations = $connection->prepare('SELECT COUNT(*) FROM location WHERE country_id = ?');
    $locations->execute([$countryId]);
    if ((int) $locations->fetchColumn() > 0) {
        return $jsonResponse($response, ['error' => 'Country cannot be deleted while locations refer to it.'], 409);
    }

    $delete = $connection->prepare('DELETE FROM country WHERE country_id = ?');
    try {
        $delete->execute([$countryId]);
    } catch (PDOException $error) {
        if ($error->getCode() === '23000') {
            return $jsonResponse($response, ['error' => 'Country cannot be deleted while locations refer to it.'], 409);
        }
        throw $error;
    }
    return $response->withStatus(204);
});
// ---------------------------------------------------------------------

//ENDPOINT ALL LOCATIONS
// ---------------------------------------------------------------------
$app->get('/locations', function (Request $request, Response $response) use ($jsonResponse) {
    $locations = (new db())->connect()
        ->query('SELECT location_id, name, country_id FROM location ORDER BY name')
        ->fetchAll(PDO::FETCH_ASSOC);
    return $jsonResponse($response, $locations);
});
// ---------------------------------------------------------------------

//ENDPOINT NEW LOCATION
// ---------------------------------------------------------------------
$app->post('/locations', function (Request $request, Response $response) use ($jsonResponse, $requestBody) {
    $body = $requestBody($request);
    if (!is_array($body) || !isset($body['name']) || !is_string($body['name'])) {
        return $jsonResponse($response, ['error' => 'A location name is required.'], 400);
    }
    $name = trim($body['name']);
    $countryId = filter_var($body['country_id'] ?? null, FILTER_VALIDATE_INT);
    if ($name === '' || strlen($name) > 255 || $countryId === false || $countryId < 1) {
        return $jsonResponse($response, ['error' => 'A valid location name and country_id are required.'], 400);
    }

    $connection = (new db())->connect();
    $countryExists = $connection->prepare('SELECT COUNT(*) FROM country WHERE country_id = ?');
    $countryExists->execute([$countryId]);
    if ((int) $countryExists->fetchColumn() === 0) {
        return $jsonResponse($response, ['error' => 'Country not found.'], 404);
    }

    $insert = $connection->prepare('INSERT INTO location (name, country_id) VALUES (?, ?)');
    $insert->execute([$name, $countryId]);
    $query = $connection->prepare(
        'SELECT location_id, name, country_id FROM location WHERE location_id = ?'
    );
    $query->execute([(int) $connection->lastInsertId()]);
    return $jsonResponse($response, $query->fetch(PDO::FETCH_ASSOC), 201);
});
// ---------------------------------------------------------------------

//ENDPOINT DELETE LOCATION
// ---------------------------------------------------------------------
$app->delete('/locations/{id:\d+}', function (Request $request, Response $response, $args) use ($jsonResponse) {
    $connection = (new db())->connect();
    $delete = $connection->prepare('DELETE FROM location WHERE location_id = ?');
    $delete->execute([(int) $args['id']]);
    if ($delete->rowCount() === 0) {
        return $jsonResponse($response, ['error' => 'Location not found.'], 404);
    }
    return $response->withStatus(204);
});
// ---------------------------------------------------------------------

//ENDPOINT ALL EMPLOYEE CERTIFICATE INFO
// ---------------------------------------------------------------------
$app->get('/employee_certificates', function (Request $request, Response $response) {
    $names = (new db())->connect()
        ->query('SELECT * FROM employee_certificate')
        ->fetchAll(PDO::FETCH_ASSOC);

    $json = json_encode($names);
    if ($json === false) {
        throw new RuntimeException(json_last_error_msg());
    }

    $response->getBody()->write($json);
    return $response;
});
// ---------------------------------------------------------------------

//ENDPOINT SPECIFIC EMPLOYEE CERTIFICATE INFO
// ---------------------------------------------------------------------
$app->get('/employee_certificates/{id:\d+}', function (Request $request, Response $response,$args = []) {
    $query = (new db())->connect()->prepare('SELECT * FROM employee_certificate WHERE employee_id = ?');
    $query->execute([$args['id']]);
    $names = $query->fetchAll(PDO::FETCH_ASSOC);

    $json = json_encode($names);
    if ($json === false) {
        throw new RuntimeException(json_last_error_msg());
    }

    $response->getBody()->write($json);
    return $response;
});
// ---------------------------------------------------------------------

//ENDPOINT ALL EMPLOYEE TRAINING INFO
// ---------------------------------------------------------------------
$app->get('/employee_training', function (Request $request, Response $response) {
    $names = (new db())->connect()
        ->query('SELECT * FROM training')
        ->fetchAll(PDO::FETCH_ASSOC);

    $json = json_encode($names);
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

    $json = json_encode($names);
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

    $json = json_encode($names);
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

    $json = json_encode($names);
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

    $json = json_encode($names);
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

    $json = json_encode($names);
    if ($json === false) {
        throw new RuntimeException(json_last_error_msg());
    }

    $response->getBody()->write($json);
    return $response;
});
// ---------------------------------------------------------------------

$app->get('/{routes:.+}', function ($request, $response) {
    $response->getBody()->write(json_encode(['error' => 'Not found']));
    return $response->withStatus(404);
});



$app->add(function (Request $request, RequestHandler $handler) {
    $response = $handler->handle($request);
    return $response->withHeader('Content-Type', 'application/json');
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
        ]);
}