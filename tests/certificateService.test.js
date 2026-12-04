import assert from "node:assert/strict";
import test from "node:test";
import { getCertificateImportCategories, getCertificates, importCertificates, previewCertificateImport, saveCertificateAward, saveCertificateType } from "../src/services/certificateService.js";

test("certificates count unique employees and match numeric and string database IDs", async (context) => {
  context.mock.method(globalThis, "fetch", async (url) => ({
    ok: true,
    json: async () => url === "/api/certificates"
      ? [
        { certificate_type_id: 1, name: "BHV" },
        { certificate_type_id: "2", name: "VCA", description: "Veiligheid", category: "Veiligheid" },
        { certificate_type_id: 3, name: "EHBO" },
      ]
      : [
        { certificate_type_id: "1", employee_id: 10 },
        { certificate_type_id: 1, employee_id: "10" },
        { certificate_type_id: 1, employee_id: 11 },
        { certificate_type_id: 2, employee_id: 10 },
      ],
  }));

  const certificates = await getCertificates();
  assert.deepEqual(certificates.map(({ id, employeeIds }) => ({ id, employeeIds })), [
    { id: "1", employeeIds: ["10", "11"] },
    { id: "2", employeeIds: ["10"] },
    { id: "3", employeeIds: [] },
  ]);
  assert.equal(certificates[0].category, "");
  assert.equal(certificates[0].description, "");
  assert.equal(certificates[1].category, "Veiligheid");
});

test("a failed certificate or employee-link request reports an error instead of incorrect counts", async (context) => {
  for (const failedUrl of ["/api/certificates", "/api/employee_certificates"]) {
    const fetchMock = context.mock.method(globalThis, "fetch", async (url) => ({
      ok: url !== failedUrl,
      json: async () => [],
    }));
    await assert.rejects(getCertificates(), /De certificaten konden niet worden opgehaald/);
    fetchMock.mock.restore();
  }
});

test("an empty certificate catalogue remains empty", async (context) => {
  context.mock.method(globalThis, "fetch", async () => ({ ok: true, json: async () => [] }));
  assert.deepEqual(await getCertificates(), []);
});

test("the register preserves each proof and each skill reference on reload", async (context) => {
  context.mock.method(globalThis, "fetch", async (url) => ({
    ok: true,
    json: async () => url === "/api/certificates" ? [{
      certificate_type_id: 1,
      name: "PRINCE2 Foundation",
      kind: "qualification",
      linked_skills: [
        { skill_id: 2, name: "Eigen vaardigheid" },
        { skill_id: 3, name: "Projectbeheer", esco_id: "http://data.europa.eu/esco/skill/7106b5df-e017-4c28-8c40-98814db5b775" },
      ],
    }] : [
      { employee_certificate_id: 10, certificate_type_id: 1, employee_id: 5, expiry_date: null, has_no_expiry: 0 },
      { employee_certificate_id: 11, certificate_type_id: 1, employee_id: "5", expiry_date: null, has_no_expiry: "1", issuer: "Opleider" },
    ],
  }));

  const [type] = await getCertificates();
  assert.equal(type.kind, "qualification");
  assert.deepEqual(type.employeeIds, ["5"]);
  assert.deepEqual(type.awards.map(({ id, hasNoExpiry }) => [id, hasNoExpiry]), [["10", false], ["11", true]]);
  assert.equal(type.awards[1].issuer, "Opleider");
  assert.deepEqual(type.linkedSkills.map(({ id }) => id), ["2", "3"]);
  assert.match(type.linkedSkills[1].escoUri, /7106b5df/);
});

test("type edits send skill IDs and award edits keep both with-date and no-date fields explicit", async (context) => {
  const apiError = "De vervaldatum mag niet vóór de afgiftedatum liggen.";
  const fetchMock = context.mock.method(globalThis, "fetch", async (url) => {
    const typeEndpoint = url.startsWith("/api/certificates/");
    return {
      ok: typeEndpoint,
      json: async () => typeEndpoint ? { certificate_type_id: 1, name: "Heftruck", linked_skills: [] } : { message: apiError },
    };
  });
  await saveCertificateType({ id: "1", name: "Heftruck", category: "Techniek", kind: "certificate", skillIds: [] });
  await assert.rejects(saveCertificateAward({ id: "17", employeeId: "5", certificateTypeId: "1", issueDate: "2026-12-03", expiryDate: null, hasNoExpiry: true }), { message: apiError });
  const [type, award] = fetchMock.mock.calls.map(({ arguments: args }) => args);
  assert.equal(type[1].method, "PATCH");
  assert.deepEqual(JSON.parse(type[1].body).skill_ids, []);
  assert.equal(award[0], "/api/employee_certificates/17");
  assert.equal(award[1].method, "PATCH");
  assert.deepEqual(JSON.parse(award[1].body), {
    employee_id: "5", certificate_type_id: "1", issue_date: "2026-12-03", expiry_date: null, has_no_expiry: true,
  });
});

test("import confirms the reviewed CSV rows with the preview token", async (context) => {
  const rows = [{ rowNumber: 2, values: { name: "Testcertificaat", category: "Techniek" } }];
  const preview = { rows: [{ ...rows[0], action: "add" }], counts: { added: 1, updated: 0, skipped: 0, errors: 0 }, previewToken: "review-token" };
  const fetchMock = context.mock.method(globalThis, "fetch", async (url) => ({
    ok: true,
    json: async () => url.endsWith("/categories") ? { categories: ["Techniek"] } : preview,
  }));
  assert.deepEqual(await getCertificateImportCategories(), ["Techniek"]);
  assert.deepEqual(await previewCertificateImport({ rows, overwrite: false }), preview);
  await importCertificates({ rows, overwrite: false, previewToken: preview.previewToken });

  const [, previewCall, commitCall] = fetchMock.mock.calls;
  assert.equal(previewCall.arguments[0], "/api/certificates/import/preview");
  assert.deepEqual(JSON.parse(previewCall.arguments[1].body), { rows, overwrite: false });
  assert.equal(commitCall.arguments[0], "/api/certificates/import");
  assert.equal(commitCall.arguments[1].method, "POST");
  assert.deepEqual(JSON.parse(commitCall.arguments[1].body), { rows, overwrite: false, previewToken: "review-token" });
});

test("import surfaces API rejection and an unconfirmed connection failure", async (context) => {
  const stale = { message: "Controleer de import opnieuw.", rows: [] };
  const fetchMock = context.mock.method(globalThis, "fetch", async () => ({
    ok: false,
    status: 409,
    json: async () => stale,
  }));
  const payload = { rows: [], overwrite: false, previewToken: "old" };
  await assert.rejects(importCertificates(payload), (error) =>
    error.status === 409 && error.payload === stale && error.message === stale.message);

  fetchMock.mock.mockImplementation(async () => { throw new TypeError("Failed to fetch"); });
  await assert.rejects(importCertificates(payload), /importresultaat niet bevestigd/);
});
