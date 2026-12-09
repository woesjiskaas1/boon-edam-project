import test from "node:test";
import assert from "node:assert/strict";
import { detectSheetType, buildQueue, extractRolesAndSkills } from "../src/utils/importDetect.js";

const sheet = (name, rows) => ({ name, rows });

test("per tabblad wordt geraden wat erin staat", () => {
  assert.equal(detectSheetType(sheet("Blad1", [["Voornaam", "Achternaam", "E-mail", "Land", "Rollen", "Skills"], ["Jan", "Jansen", "jan@x.nl", "NL", "Monteur", "Lassen"]])), "employees");
  assert.equal(detectSheetType(sheet("Rollen", [["Naam", "Omschrijving", "Skills"], ["Monteur", "", "Lassen"]])), "roles");
  assert.equal(detectSheetType(sheet("Skills", [["Skill", "Categorie"], ["Lassen", "Techniek"]])), "skills");
  assert.equal(detectSheetType(sheet("Zertifikate", [["Zertifikat", "Kategorie"], ["VCA", "Sicherheit"]])), "certificates");
  assert.equal(detectSheetType(sheet("Sites", [["Country", "Office"], ["Spain", "Madrid"]])), "locations");
  // Niets herkend: overslaan.
  assert.equal(detectSheetType(sheet("Notities", [["Bla", "Bla"], ["x", "y"]])), "");
});

test("rollen en skills uit een medewerkerslijst halen, zonder dubbelen", () => {
  const people = sheet("Mensen", [
    ["Voornaam", "Achternaam", "E-mail", "Land", "Rollen", "Skills"],
    ["Jan", "Jansen", "jan@x.nl", "NL", "Monteur; Planner", "Lassen"],
    ["Piet", "Smit", "piet@x.nl", "NL", "monteur", "Lassen, Plannen"],
  ]);
  const { roles, skills } = extractRolesAndSkills(people);
  assert.deepEqual(roles.rows, [["Naam"], ["Monteur"], ["Planner"]]);
  assert.deepEqual(skills.rows, [["Skill"], ["Lassen"], ["Plannen"]]);
});

test("de volgorde: landen, skills, certificaten, rollen, medewerkers", () => {
  const people = sheet("Mensen", [["Voornaam", "Achternaam", "E-mail", "Land", "Rollen"], ["Jan", "Jansen", "jan@x.nl", "NL", "Monteur"]]);
  const plan = [
    { sheet: people, type: "employees" },
    { sheet: sheet("Rollen", [["Naam"]]), type: "roles" },
    { sheet: sheet("Weg", [["x"]]), type: "" },
    { sheet: sheet("Landen", [["Land"]]), type: "locations" },
  ];
  const queue = buildQueue(plan, true);
  assert.deepEqual(queue.map((item) => [item.type, item.generated]), [
    ["locations", false], ["roles", false], ["roles", true], ["employees", false],
  ]);
  assert.equal(buildQueue(plan, false).length, 3);
});

test("een tabblad met alleen zinnen wordt overgeslagen", () => {
  const notes = sheet("Notities", [["Rollen en skills komen uit ESCO en medewerkers zijn verzonnen."], ["Nog een zin over landen."]]);
  assert.equal(detectSheetType(notes), "");
});
