<?php
/**
 * Connect MySQL with PDO class
 */
class db {
  
  private $dbhost = 'localhost';
  private $dbuser = 'root';
  private $dbpass = '';
  private $dbname = 'test_db';

  public function connect() {
    $options = [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION];
    $host = getenv('BOON_EDAM_DB_HOST') ?: $this->dbhost;
    $port = getenv('BOON_EDAM_DB_PORT') ?: '3306';
    $server = new PDO(
      "mysql:host=$host;port=$port;charset=utf8mb4",
      $this->dbuser,
      $this->dbpass,
      $options
    );
    $database = str_replace('`', '``', $this->dbname);
    $server->exec("CREATE DATABASE IF NOT EXISTS `$database`");

    $dbConn = new PDO(
      "mysql:host=$host;port=$port;dbname=$this->dbname;charset=utf8mb4",
      $this->dbuser,
      $this->dbpass,
      $options
    );
    $schema = file_get_contents(__DIR__ . '/database.sql');
    if ($schema === false) {
      throw new RuntimeException('Could not read database.sql');
    }
    $seedStatements = [];
    foreach (array_filter(array_map('trim', explode(';', $schema))) as $statement) {
      if (preg_match('/^DROP\b/i', $statement)) {
        throw new RuntimeException('database.sql cannot contain DROP statements because it runs during API requests.');
      }
      if (stripos($statement, 'INSERT') === 0) {
        $seedStatements[] = $statement;
        continue;
      }

      $dbConn->exec($statement);
    }

    $this->addMissingColumns($dbConn, 'certificate_type', [
      'category' => 'VARCHAR(255) NULL',
      'kind' => "ENUM('certificate', 'diploma', 'qualification') NOT NULL DEFAULT 'certificate'",
    ]);
    $this->addMissingColumns($dbConn, 'employee_certificate', [
      'has_no_expiry' => 'BOOLEAN NOT NULL DEFAULT FALSE',
      'issuer' => 'VARCHAR(255) NULL',
    ]);
    $this->addMissingColumns($dbConn, 'skill', [
      'category' => 'VARCHAR(255) NULL',
      'esco_id' => 'VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin NULL UNIQUE',
      'esco_title' => 'VARCHAR(255) NULL',
      'esco_category_uri' => 'VARCHAR(255) NULL',
      'esco_category_code' => 'VARCHAR(50) NULL',
      'is_active' => 'BOOLEAN NOT NULL DEFAULT TRUE',
    ]);

    $employeeColumns = $dbConn->query('SHOW COLUMNS FROM employee')->fetchAll(PDO::FETCH_COLUMN);
    if (!in_array('adress', $employeeColumns, true)) {
      $dbConn->exec('ALTER TABLE employee ADD adress VARCHAR(255) NULL');
    }
    if (!in_array('middle_name', $employeeColumns, true)) {
      $dbConn->exec('ALTER TABLE employee ADD middle_name VARCHAR(50) NULL');
    }
    if (!in_array('phone', $employeeColumns, true)) {
      if (in_array('phone_number', $employeeColumns, true)) {
        $dbConn->exec('ALTER TABLE employee CHANGE phone_number phone VARCHAR(20) NULL');
      } elseif (in_array('phoner', $employeeColumns, true)) {
        $dbConn->exec('ALTER TABLE employee CHANGE phoner phone VARCHAR(20) NULL');
      } else {
        $dbConn->exec('ALTER TABLE employee ADD phone VARCHAR(20) NULL');
      }
    }

    $employeeCount = (int) $dbConn->query('SELECT COUNT(*) FROM employee')->fetchColumn();
    if ($employeeCount === 0) {
      foreach ($seedStatements as $statement) {
        $dbConn->exec($statement);
      }
    }

    $skillColumns = $dbConn->query('SHOW COLUMNS FROM skill')->fetchAll(PDO::FETCH_COLUMN);
    $columnMigrations = [
      'skill' => [
        'is_active' => 'BOOLEAN DEFAULT TRUE',
        'category' => 'VARCHAR(150) NULL',
        'esco_id' => 'VARCHAR(255) NULL',
        'esco_title' => 'VARCHAR(255) NULL',
      ],
      'job_role' => [
        'esco_uri' => 'VARCHAR(255) NULL',
        'esco_code' => 'VARCHAR(20) NULL',
        'esco_title' => 'VARCHAR(255) NULL',
      ],
      'certificate_type' => [
        'category' => 'VARCHAR(150) NULL',
      ],
    ];
    foreach ($columnMigrations as $table => $columns) {
      $existingColumns = $table === 'skill'
        ? $skillColumns
        : $dbConn->query("SHOW COLUMNS FROM `$table`")->fetchAll(PDO::FETCH_COLUMN);
      foreach ($columns as $column => $definition) {
        if (!in_array($column, $existingColumns, true)) {
          $dbConn->exec("ALTER TABLE `$table` ADD `$column` $definition");
        }
      }
    }

    $uniqueIndexes = [
      'skill' => ['esco_id'],
      'job_role' => ['esco_uri'],
    ];
    foreach ($uniqueIndexes as $table => $columns) {
      foreach ($columns as $column) {
        $indexes = $dbConn->query("SHOW INDEX FROM `$table`")->fetchAll(PDO::FETCH_ASSOC);
        $hasUniqueIndex = false;
        foreach ($indexes as $index) {
          if ($index['Column_name'] === $column && (int) $index['Non_unique'] === 0) {
            $hasUniqueIndex = true;
            break;
          }
        }
        if (!$hasUniqueIndex) {
          $dbConn->exec("ALTER TABLE `$table` ADD UNIQUE (`$column`)");
        }
      }
    }

    $jobRoleSeed = file_get_contents(__DIR__ . '/job-role-seed.sql');
    if ($jobRoleSeed === false) {
      throw new RuntimeException('Could not read job-role-seed.sql');
    }
    $jobRoleCount = (int) $dbConn->query('SELECT COUNT(*) FROM job_role')->fetchColumn();
    if ($jobRoleCount === 0) {
      foreach (array_filter(array_map('trim', explode(';', $jobRoleSeed))) as $statement) {
        $dbConn->exec($statement);
      }
    }

    return $dbConn;
  }

  private function addMissingColumns(PDO $connection, string $table, array $definitions): void {
    $existing = $connection->query("SHOW COLUMNS FROM $table")->fetchAll(PDO::FETCH_COLUMN);
    foreach (array_diff_key($definitions, array_fill_keys($existing, true)) as $column => $definition) {
      try {
        $connection->exec("ALTER TABLE $table ADD $column $definition");
      } catch (PDOException $error) {
        // A concurrent request may finish the same migration after SHOW COLUMNS.
        if ((int) ($error->errorInfo[1] ?? 0) !== 1060) {
          throw $error;
        }
      }
    }
  }
}
