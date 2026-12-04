import test from "node:test";
import assert from "node:assert/strict";
import countries from "../src/data/countries.js";
import locations from "../src/data/locations.js";
import { parseCsv, detectDelimiter, decodeText } from "../src/utils/importParserCore.js";
import {
  guessFieldForHeader,
  isSensitiveHeader,
  findHeaderRow,
  splitFullName,
  splitDutchPrefix,
  fixCase,
  matchCountry,
  matchLocation,
  matchItem,
  buildImportRows,
  guessMapping,
} from "../src/utils/importMatching.js";

test("kolomkoppen in verschillende talen worden herkend", () => {
  assert.equal(guessFieldForHeader("Voornaam"), "firstName");
  assert.equal(guessFieldForHeader("Vorname"), "firstName");
  assert.equal(guessFieldForHeader("Prénom"), "firstName");
  assert.equal(guessFieldForHeader("Nachname"), "lastName");
  assert.equal(guessFieldForHeader("Nom de famille"), "lastName");
  assert.equal(guessFieldForHeader("E-Mail-Adresse"), "email");
  assert.equal(guessFieldForHeader("Courriel"), "email");
  assert.equal(guessFieldForHeader("Standort"), "location");
  assert.equal(guessFieldForHeader("Job Title"), "roles");
  assert.equal(guessFieldForHeader("Fonction"), "roles");
  assert.equal(guessFieldForHeader("姓名"), "fullName");
  assert.equal(guessFieldForHeader("E-mail werk"), "email");
});

test("gevoelige kolommen worden herkend, maar niet te snel", () => {
  assert.equal(isSensitiveHeader("Geboortedatum"), true);
  assert.equal(isSensitiveHeader("Date of birth"), true);
  assert.equal(isSensitiveHeader("BSN"), true);
  assert.equal(isSensitiveHeader("Gehalt"), true);
  assert.equal(isSensitiveHeader("Tel."), true);
  assert.equal(isSensitiveHeader("Hotel"), false);
  assert.equal(isSensitiveHeader("Afdeling"), false);
});

test("e-mailadres is geen adres", () => {
  const mapping = guessMapping(["E-mailadres", "Adres"]);
  assert.equal(mapping[0].field, "email");
  assert.equal(mapping[1].sensitive, true);
});

test("kopregel onder een titel wordt gevonden", () => {
  const rows = [["Export HR 2026"], [], ["Vorname", "Nachname", "Land"], ["Anna", "Müller", "DE"]].filter((r) => r.length);
  assert.equal(findHeaderRow(rows), 1);
});

test("namen splitsen", () => {
  assert.deepEqual(splitFullName("Jansen, Piet"), { firstName: "Piet", middleName: "", lastName: "Jansen" });
  assert.deepEqual(splitFullName("Piet van der Berg", { dutch: true }), { firstName: "Piet", middleName: "van der", lastName: "Berg" });
  assert.deepEqual(splitFullName("Anna von Berg"), { firstName: "Anna", middleName: "", lastName: "von Berg" });
  assert.deepEqual(splitFullName("张伟"), { firstName: "伟", middleName: "", lastName: "张" });
  assert.deepEqual(splitFullName("Wang Wei", { familyNameFirst: true }), { firstName: "Wei", middleName: "", lastName: "Wang" });
  assert.deepEqual(splitDutchPrefix("de Vries"), { middleName: "de", lastName: "Vries" });
  assert.equal(fixCase("JAN JANSEN"), "Jan Jansen");
  assert.equal(fixCase("o'neill-smith"), "O'Neill-Smith");
  assert.equal(fixCase("McDonald"), "McDonald");
});

test("landen in veel schrijfwijzen", () => {
  for (const raw of ["Deutschland", "DE", "deu", "Germany", "Allemagne", "德国"]) {
    assert.equal(matchCountry(raw, countries), "Duitsland", raw);
  }
  assert.equal(matchCountry("Holland", countries), "Nederland");
  assert.equal(matchCountry("UK", countries), "Verenigd Koninkrijk");
  assert.equal(matchCountry("États-Unis", countries), "Verenigde Staten");
  assert.equal(matchCountry("Belgique", countries), "België");
  assert.equal(matchCountry("Atlantis", countries), "");
  assert.equal(matchCountry("Atlantis", countries, { country: { atlantis: "Zweden" } }), "Zweden");
});

test("vestigingen binnen het land", () => {
  assert.equal(matchLocation("Kaarst", "Duitsland", locations), "Kaarst");
  assert.equal(matchLocation("Boon Edam Deutschland GmbH, Kaarst", "Duitsland", locations), "Kaarst");
  assert.equal(matchLocation("Oslo", "Noorwegen", locations), "Lysaker");
  assert.equal(matchLocation("HQ", "Nederland", locations), "Edam (hoofdkantoor)");
  assert.equal(matchLocation("Kaarst", "Nederland", locations), "");
});

test("rollen op naam, ESCO-naam en eerdere koppeling", () => {
  const roles = [{ id: 1, name: "Servicemonteur", escoTitle: "Installatiemonteur liften" }];
  assert.equal(matchItem("servicemonteur", roles, "role"), 1);
  assert.equal(matchItem("Installatiemonteur liften", roles, "role"), 1);
  assert.equal(matchItem("Techniker", roles, "role"), null);
  assert.equal(matchItem("Techniker", roles, "role", { role: { techniker: 1 } }), 1);
});

test("hele import: statussen per rij", () => {
  const rows = [
    ["Vorname", "Nachname", "E-Mail", "Land", "Standort", "Funktion"],
    ["Anna", "Müller", "anna@boonedam.com", "DE", "Kaarst", "Servicemonteur"],
    ["Piet", "van der Berg", "piet@boonedam.com", "Holland", "Edam", "Techniker"],
    ["Zonder", "Mail", "", "DE", "", ""],
    ["Al", "Bekend", "jan@boonedam.com", "NL", "", "Servicemonteur"],
    ["Onbekend", "Land", "x@boonedam.com", "Atlantis", "", ""],
  ];
  const context = {
    countries, locations, learned: {},
    jobRoles: [{ id: 1, name: "Servicemonteur", defaultSkills: [7, 8] }],
    skills: [{ id: 7, name: "Klantcontact" }, { id: 8, name: "Onderhoud" }],
    employees: [{ email: "jan@boonedam.com" }],
  };
  const { rows: result, unresolved } = buildImportRows({
    rows, headerIndex: 0, mapping: guessMapping(rows[0]), nameOrder: "first-last", context, choices: {},
  });
  assert.equal(result[0].status, "ok");
  assert.deepEqual(result[0].skillIds, [7, 8]);
  assert.equal(result[1].middleName, "van der");
  assert.equal(result[1].lastName, "Berg");
  assert.equal(result[1].status, "warning");
  assert.equal(result[2].status, "error");
  assert.equal(result[3].status, "duplicate");
  assert.equal(result[4].status, "error");
  assert.equal(unresolved.role.get("techniker").count, 1);
  assert.equal(unresolved.country.get("atlantis").count, 1);
});

test("CSV: puntkomma, aanhalingstekens en Windows-tekenset", () => {
  const text = 'Naam;Land\n"Jansen; Piet";NL\n';
  assert.equal(detectDelimiter(text), ";");
  assert.deepEqual(parseCsv(text), [["Naam", "Land"], ["Jansen; Piet", "NL"]]);
  const latin1 = new Uint8Array([0x4d, 0xfc, 0x6c, 0x6c, 0x65, 0x72]); // "Müller" in Windows-1252
  assert.equal(decodeText(latin1.buffer), "Müller");
});
