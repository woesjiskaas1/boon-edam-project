import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runImportBatch } from "../src/utils/importBatch.js";
import { buildQueue, detectSheetType, IMPORT_ORDER } from "../src/utils/importDetect.js";
import { readImportFile } from "../src/utils/importParser.js";

test("allesimport koppelt de vijf tabbladen van het voorbeeldbestand", async () => {
  const filename = "voorbeeld-algemeen-importeren.xlsx";
  const content = await readFile(new URL(`../public/data/${filename}`, import.meta.url));
  const sheets = await readImportFile(new File([content], filename));
  const plan = sheets.map((sheet) => ({ sheet, type: detectSheetType(sheet) }));
  assert.deepEqual(plan.map(({ type }) => type), IMPORT_ORDER);

  const calls = [];
  const progress = [];
  const save = (type, response) => async (data, context) => {
    calls.push(type);
    return response(data, context);
  };
  const setups = {
    locations: { context: {}, onImportRow: save("locations", ({ country, location }) => ({
      country, location: { name: location, country: country.name },
    })) },
    skills: { context: { categories: [] }, onImportRow: save("skills", (data) => ({ id: calls.length, ...data })) },
    certificates: { context: { categories: [] }, onImportRow: save("certificates", (data) => data) },
    roles: { context: {}, onImportRow: save("roles", (data) => ({
      id: calls.length, name: data.name, defaultSkills: data.skills.map(({ id }) => id),
    })) },
    employees: { context: {}, onImportRow: save("employees", (data, context) => {
      assert.equal(data.roleIds.length, 1);
      assert.equal(data.skillIds.length, 3);
      assert.ok(context.jobRoles.some(({ id }) => id === data.roleIds[0]));
      assert.ok(data.skillIds.every((id) => context.skills.some((skill) => skill.id === id)));
      assert.ok(context.locations.some(({ name, country }) => name === data.location && country === data.country));
      return data;
    }) },
  };

  const summaries = await runImportBatch({
    queue: buildQueue(plan, true), setups,
    onProgress: (completed) => progress.push(completed),
  });
  assert.deepEqual([...new Set(calls)], IMPORT_ORDER);
  assert.deepEqual(progress, [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(summaries.reduce((total, { imported }) => total + imported, 0), 26);
  assert.equal(summaries.reduce((total, { duplicate }) => total + duplicate, 0), 4);
  assert.ok(summaries.every(({ issues }) => issues.length === 0));
});

test("allesimport meldt fouten en probeert een deels aangemaakte medewerker niet opnieuw", async () => {
  const attempts = [];
  const employeeSheet = (name, data) => ({
    type: "employees",
    sheet: { name, rows: [["Voornaam", "Achternaam", "E-mail", "Land", "Vestiging"], ...data] },
  });
  const partialEmployee = ["Noor", "Voorbeeld", "noor@demo.example", "België", ""];
  const summaries = await runImportBatch({
    queue: [
      employeeSheet("Medewerkers", [
        ["Milan", "Voorbeeld", "milan@demo.example", "België", "Onbekende vestiging"],
        partialEmployee,
      ]),
      employeeSheet("Overige medewerkers", [
        partialEmployee,
        ["Lina", "Voorbeeld", "lina@demo.example", "België", ""],
      ]),
    ],
    setups: { employees: {
      context: { countries: [{ name: "België", code: "be" }] },
      onImportRow: async (data, context) => {
        attempts.push(data.email);
        if (data.email === "noor@demo.example") {
          throw Object.assign(new Error("Koppeling mislukt."), { importedEmployee: data });
        }
        assert.ok(context.employees.some(({ email }) => email === "noor@demo.example"));
        return data;
      },
    } },
  });

  assert.deepEqual(attempts, ["noor@demo.example", "lina@demo.example"]);
  assert.deepEqual(summaries.map(({ imported, failed, skippedRows }) => [imported, failed, skippedRows]), [
    [0, 1, 1], [1, 0, 1],
  ]);
  assert.match(summaries[0].issues[0].message, /Vestiging onbekend/);
  assert.equal(summaries[0].issues[1].message, "Koppeling mislukt.");
  assert.match(summaries[1].issues[0].message, /eerdere poging/);
});
