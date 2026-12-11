import assert from "node:assert/strict";
import test from "node:test";
import { getEmployees } from "../src/services/employeeService.js";
import { filterEmployees, getEmployeeDirectoryStats, hasEmployeeRole } from "../src/utils/employeeDirectory.js";
import directoryFixture from "./fixtures/employee-directory.json" with { type: "json" };

test("the employee directory finds fictitious employees across the supported search fields", async (context) => {
  context.mock.method(globalThis, "fetch", async (url) => new Response(
    JSON.stringify(directoryFixture[url]),
    { status: Object.hasOwn(directoryFixture, url) ? 200 : 404 },
  ));

  const employees = await getEmployees();
  const directory = employees.filter(hasEmployeeRole);
  assert.equal(employees.length, 4);
  assert.deepEqual(directory.map(({ id }) => id), ["EMP9001", "EMP9002", "EMP9003"]);
  assert.deepEqual(getEmployeeDirectoryStats(employees), {
    employeeCount: 3,
    roleCount: 2,
    countryCount: 3,
  });

  const cases = [
    ["  ZOE   VAN DAALEN ", ["EMP9001"]],
    ["emp9002", ["EMP9002"]],
    ["project manager", ["EMP9001", "EMP9003"]],
    ["testcontact@example.com", ["EMP9001"]],
    ["BELGIE", ["EMP9002"]],
    ["garges-les-gonesse", ["EMP9003"]],
    ["support herentals", ["EMP9002"]],
    ["zoe herentals", []],
    ["EMP9999", []],
    ["EMP9004", []],
    [" ", ["EMP9001", "EMP9002", "EMP9003"]],
  ];

  for (const [query, expected] of cases) {
    assert.deepEqual(filterEmployees(directory, query).map(({ id }) => id), expected, query);
  }

  const employeesWithoutRole = employees.filter((employee) => !hasEmployeeRole(employee));
  assert.deepEqual(filterEmployees(employeesWithoutRole, "EMP9004").map(({ id }) => id), ["EMP9004"]);
});
