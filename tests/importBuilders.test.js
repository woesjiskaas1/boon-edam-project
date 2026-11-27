import test from "node:test";
import assert from "node:assert/strict";
import countries from "../src/data/countries.js";
import locations from "../src/data/locations.js";
import { findCountryCode, dutchCountryName } from "../src/utils/worldCountries.js";
import { matchCountry, matchCategory, guessMapping, findHeaderRow } from "../src/utils/importMatching.js";
import { buildRoleRows, buildSkillRows, buildCertificateRows, buildLocationRows } from "../src/utils/importBuilders.js";
import { ROLE_FIELD_ALIASES, SKILL_FIELD_ALIASES, CERTIFICATE_FIELD_ALIASES } from "../src/data/importAliases.js";

test("elk land van de wereld wordt herkend, in veel talen", () => {
  assert.equal(findCountryCode("Österreich"), "AT");
  assert.equal(findCountryCode("España"), "ES");
  assert.equal(findCountryCode("西班牙"), "ES");
  assert.equal(findCountryCode("UK"), "GB");
  assert.equal(findCountryCode("deu"), "DE");
  assert.equal(findCountryCode("Narnia"), "");
  assert.equal(dutchCountryName("AT"), "Oostenrijk");
});

test("een zelf toegevoegd land wordt in elke taal gevonden", () => {
  const withSpain = [...countries, { code: "", name: "Spanje" }];
  assert.equal(matchCountry("España", withSpain), "Spanje");
  assert.equal(matchCountry("Spain", countries), "");
});

test("categorieën worden vertaald naar de categorie van het portaal", () => {
  assert.equal(matchCategory("Safety", ["Veiligheid"]), "Veiligheid");
  assert.equal(matchCategory("Sicherheit"), "Veiligheid");
  assert.equal(matchCategory("veiligheid", ["Veiligheid"]), "Veiligheid");
  assert.equal(matchCategory("logistiek"), "Logistiek");
});

test("kolommen van rollen, skills en certificaten worden herkend", () => {
  const roleMapping = guessMapping(["Funktion", "Beschreibung", "Fähigkeiten", "ESCO-code"], ROLE_FIELD_ALIASES, ["skills"]);
  assert.deepEqual(roleMapping.map((column) => column.field), ["name", "description", "skills", "escoCode"]);
  assert.equal(guessMapping(["Compétence", "Catégorie"], SKILL_FIELD_ALIASES, [])[1].field, "category");
  assert.equal(guessMapping(["Zertifikat"], CERTIFICATE_FIELD_ALIASES, [])[0].field, "name");
  // Eén herkende kolom is genoeg om de kopregel te vinden.
  assert.equal(findHeaderRow([["Mijn skills-lijst"], [], ["Skill"], ["Lassen"]], SKILL_FIELD_ALIASES), 2);
});

const mapping = (...fields) => fields.map((field) => ({ field, sensitive: false }));

test("rollen: dubbelen, onbekende skills en ESCO", () => {
  const { rows, unresolved } = buildRoleRows({
    rows: [["Naam", "Skills", "ESCO"], ["HR Manager", "", ""], ["Monteur", "Lassen; Schweißen", "7212.1"], ["", "", ""], ["Monteur", "", ""]],
    headerIndex: 0,
    mapping: mapping("name", "skills", "esco"),
    context: { jobRoles: [{ id: 1, name: "HR Manager" }], skills: [{ id: 7, name: "Lassen" }], learned: {} },
    choices: { skill: { "schweißen": 7 } },
  });
  assert.equal(rows.length, 3); // lege rij overgeslagen
  assert.equal(rows[0].status, "duplicate");
  assert.equal(rows[1].status, "ok");
  assert.deepEqual(rows[1].data.skills, [{ id: 7 }]);
  assert.equal(rows[1].data.escoCode, "7212.1");
  assert.equal(rows[1].data.escoTitle, "Monteur");
  assert.equal(rows[2].status, "duplicate");
  assert.equal(rows[2].line, 5);
  assert.equal(unresolved.skill.size, 0);
});

test("skills: zonder kolomnamen en met vertaalde categorie", () => {
  const { rows } = buildSkillRows({
    rows: [["Lassen", "Technical"], ["LEIDINGGEVEN", ""]],
    headerIndex: -1,
    mapping: mapping("name", "category"),
    context: { skills: [], categories: ["Techniek"] },
  });
  assert.equal(rows[0].line, 1);
  assert.equal(rows[0].data.category, "Techniek");
  assert.equal(rows[1].data.name, "Leidinggeven");
});

test("certificaten: afkortingen blijven hoofdletters", () => {
  const { rows } = buildCertificateRows({
    rows: [["Zertifikat", "Kategorie"], ["VCA", "Sicherheit"], ["bhv", ""]],
    headerIndex: 0,
    mapping: mapping("name", "category"),
    context: { certificates: [{ name: "BHV" }], categories: ["Veiligheid"] },
  });
  assert.equal(rows[0].data.name, "VCA");
  assert.equal(rows[0].data.category, "Veiligheid");
  assert.equal(rows[1].status, "duplicate");
});

test("landen en vestigingen: nieuw, bestaand en onbekend", () => {
  const { rows, unresolved } = buildLocationRows({
    rows: [["Land", "Vestiging"], ["España", "Madrid"], ["DE", "Kaarst"], ["Deutschland", "München"], ["Nederland", ""], ["Narnia", "Kasteel"], ["Spain", "madrid"]],
    headerIndex: 0,
    mapping: mapping("country", "location"),
    context: { countries, locations, learned: {} },
    choices: {},
  });
  assert.deepEqual(rows[0].data, { country: { name: "Spanje", code: "es" }, location: "Madrid" });
  assert.equal(rows[0].status, "ok");
  assert.equal(rows[1].status, "duplicate"); // Kaarst bestaat al
  assert.equal(rows[2].data.country.name, "Duitsland");
  assert.equal(rows[2].status, "ok");
  assert.equal(rows[3].status, "duplicate"); // Nederland bestaat al
  assert.equal(rows[4].status, "error");
  assert.equal(unresolved.newCountry.size, 1);
  assert.equal(rows[5].status, "duplicate"); // Madrid staat al eerder in het bestand
});
