import assert from "node:assert/strict";
import test from "node:test";
import {
  certificateImportFields,
  getUnknownCertificateCategories,
  mapCertificateRows,
  maxCertificateImportRows,
  parseCertificateCsv,
  suggestCertificateMapping,
} from "../src/utils/certificateImport.js";

test("the Dutch CSV template automatically maps all certificate fields", () => {
  const document = parseCertificateCsv(
    '\uFEFFNaam;Omschrijving;Categorie;Geldigheid in maanden;Actief\r\nVeilig werken;"Training; praktijk";Techniek;24;Ja\r\n',
  );
  const mapping = suggestCertificateMapping(document.headers);
  assert.deepEqual(Object.keys(mapping), certificateImportFields.map(({ key }) => key));
  assert.deepEqual(mapCertificateRows(document.rows, mapping), [{
    rowNumber: 2,
    values: {
      name: "Veilig werken",
      description: "Training; praktijk",
      category: "Techniek",
      validity_period_months: "24",
      is_active: "Ja",
    },
  }]);
});

test("quoted separators, escaped quotes, and physical row numbers survive multiline CSV fields", () => {
  const { headers, rows } = parseCertificateCsv(
    '\n"name;alias",description\r\nIntro,"Eerste regel, met komma\r\nTweede regel met ""tekst"""\r\n\r\nVervolg,""\n',
  );
  assert.deepEqual(headers, ["name;alias", "description"]);
  assert.deepEqual(rows, [
    { rowNumber: 3, cells: ["Intro", 'Eerste regel, met komma\nTweede regel met "tekst"'] },
    { rowNumber: 6, cells: ["Vervolg", ""] },
  ]);
});

test("automatic mapping prefers the first matching column and manual mapping can omit fields", () => {
  const { headers, rows } = parseCertificateCsv("Omschrijving,Name,Naam,validity_period_months,is_active\n Práctisch , Oude naam , Nieuwe naam ,18,true\n");
  assert.deepEqual(suggestCertificateMapping(headers), {
    description: 0,
    name: 1,
    validity_period_months: 3,
    is_active: 4,
  });
  assert.deepEqual(mapCertificateRows(rows, { name: 2, description: 0, category: -1 }), [
    { rowNumber: 2, values: { name: "Nieuwe naam", description: "Práctisch" } },
  ]);
});

test("category resolution handles whitespace, case variants, an explicit empty category, and inherited names", () => {
  const { headers, rows } = parseCertificateCsv("Naam;Categorie\nA; Installatie \nB;installatie\nC;techniek\nD;\nE;constructor\nF;__proto__\n");
  const mapping = suggestCertificateMapping(headers);
  assert.deepEqual(getUnknownCertificateCategories(mapCertificateRows(rows, mapping), ["Techniek"]), [
    "Installatie", "constructor", "__proto__",
  ]);
  const overrides = JSON.parse('{"Installatie":"Veiligheid","constructor":"Organisatie","__proto__":""}');
  const remapped = mapCertificateRows(rows, mapping, overrides);
  assert.deepEqual(remapped.map(({ values }) => values.category), [
    "Veiligheid", "Veiligheid", "techniek", "", "Organisatie", "",
  ]);
  assert.deepEqual(getUnknownCertificateCategories(remapped, ["Techniek", "Veiligheid", "Organisatie"]), []);
});

test("invalid CSV identifies the record that is malformed", () => {
  assert.throws(() => parseCertificateCsv('Naam;Omschrijving\nGoed;"Eerste\nTweede"\nFout'), /Rij 4 bevat 1 veld/);
  assert.throws(() => parseCertificateCsv('Naam;Omschrijving\nFout;"open\nvervolg'), /Rij 2.*ontbrekend/);
  assert.throws(() => parseCertificateCsv('Naam;Omschrijving\nFout;"tekst"hier'), /Rij 2.*aanhalingstekens/);
  assert.throws(() => parseCertificateCsv('Naam;Omschrijving\nFout;te"kst'), /Rij 2.*aanhalingstekens/);
  assert.throws(() => parseCertificateCsv(" \n\t"), /geen koprij/);
  assert.throws(() => parseCertificateCsv("Naam\n"), /geen certificaten/);
  assert.throws(() => parseCertificateCsv("Naam\n\0"), /ongeldig teken/);
});

test("only physical blank lines are discarded and the import is limited to 500 records", () => {
  const { rows } = parseCertificateCsv("Naam;Categorie\n\n;\n  \n");
  assert.deepEqual(rows, [{ rowNumber: 3, cells: ["", ""] }]);
  const csv = `Naam\n${"Certificaat\n".repeat(maxCertificateImportRows)}`;
  assert.equal(parseCertificateCsv(csv).rows.length, maxCertificateImportRows);
  assert.throws(() => parseCertificateCsv(`${csv}Extra\n`), /maximaal 500 certificaten/);
});
