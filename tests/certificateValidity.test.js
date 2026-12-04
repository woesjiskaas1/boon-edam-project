import assert from "node:assert/strict";
import test from "node:test";
import {
  formatCertificateExpiry,
  getCertificateExpiryGroups,
  getCertificatePeriod,
  getCertificateStatus,
  getCertificateToday,
  getEffectiveCertificateAwards,
} from "../src/utils/certificateValidity.js";

const period = getCertificatePeriod(3, "2026-12-03");

test("the planning window rolls over the year and clamps short calendar months", () => {
  assert.deepEqual(period, { today: "2026-12-03", endDate: "2027-03-03" });
  assert.equal(getCertificatePeriod(3, "2026-11-30").endDate, "2027-02-28");
  assert.equal(getCertificatePeriod(1, "2028-01-31").endDate, "2028-02-29");
  assert.equal(getCertificatePeriod(1, "2028-08-31").endDate, "2028-09-30");
  assert.equal(getCertificateToday(new Date("2026-12-02T23:15:00Z")), "2026-12-03");
  assert.equal(getCertificateToday(new Date("2026-07-14T22:15:00Z")), "2026-07-15");
});

test("the expiry day and the last day of the planning period are inclusive", () => {
  const status = (expiryDate) => getCertificateStatus({ expiryDate }, period);
  assert.equal(status("2026-12-02"), "expired");
  assert.equal(status("2026-12-03"), "expiring");
  assert.equal(status("2027-03-03"), "expiring");
  assert.equal(status("2027-03-04"), "valid");
});

test("unknown, malformed and explicitly unlimited expiry are distinguished", () => {
  assert.equal(getCertificateStatus({}, period), "unknown");
  assert.equal(getCertificateStatus({ expiryDate: "2027-02-29" }, period), "unknown");
  assert.equal(getCertificateStatus({ expiryDate: "0000-00-00" }, period), "unknown");
  assert.equal(getCertificateStatus({ issueDate: "2027-01-01", expiryDate: "2029-01-01" }, period), "unknown");
  assert.equal(getCertificateStatus({ issueDate: "2026-11-30", expiryDate: "2026-11-28" }, period), "unknown");
  assert.equal(getCertificateStatus({ expiryDate: null, hasNoExpiry: true }, period), "no-expiry");
  assert.equal(formatCertificateExpiry({ expiryDate: null, hasNoExpiry: false }), "Onbekend");
  assert.equal(formatCertificateExpiry({ expiryDate: null, hasNoExpiry: true }), "Geen vervaldatum");
});

test("a valid renewal supersedes an expired record and duplicate evidence never counts twice", () => {
  const expired = { id: "old", employeeId: "10", issueDate: "2025-11-05", expiryDate: "2026-11-05" };
  const soon = { id: "soon", employeeId: 10, issueDate: "2026-01-05", expiryDate: "2027-01-05" };
  const renewal = { id: "renewed", employeeId: "10", issueDate: "2026-12-03", expiryDate: "2027-12-03" };
  const future = { id: "future", employeeId: "10", issueDate: "2026-12-04", hasNoExpiry: true };
  assert.deepEqual(getEffectiveCertificateAwards([expired, soon, { ...renewal }, future, renewal], period), [
    { award: renewal, status: "valid" },
  ]);
  const indefinite = { employeeId: "10", issueDate: "2026-02-01", hasNoExpiry: true };
  assert.deepEqual(getEffectiveCertificateAwards([renewal, indefinite, expired], period), [
    { award: indefinite, status: "no-expiry" },
  ]);
});

test("without current proof the latest earned record drives expired or unknown status", () => {
  const expired = { employeeId: "35", issueDate: "2024-01-01", expiryDate: "2026-08-01" };
  const recent = { employeeId: "35", issueDate: "2026-10-01", expiryDate: null };
  const earliest = { employeeId: "35", issueDate: "2022-10-01", expiryDate: null };
  const future = { employeeId: "35", issueDate: "2027-10-01", expiryDate: null };
  assert.deepEqual(getEffectiveCertificateAwards([expired, recent, future], period), [{ award: recent, status: "unknown" }]);
  assert.deepEqual(getEffectiveCertificateAwards([future, earliest, expired], period), [{ award: expired, status: "expired" }]);
});

test("eight expiring forklift certificates form one named, sorted group of unique employees", () => {
  const employees = Array.from({ length: 8 }, (_, index) => ({
    id: `EMP00${index + 1}`,
    databaseId: index + 10,
    name: `Medewerker ${index + 1}`,
  }));
  const soon = employees.map(({ databaseId }, index) => ({
    employeeId: String(databaseId),
    expiryDate: `2027-01-${String(index + 1).padStart(2, "0")}`,
  }));
  const forklift = { id: "fork", name: "Heftruckcertificaat", awards: [...soon.toReversed(), soon[0], { employeeId: 10, expiryDate: "2026-01-02" }] };
  const other = { id: "other", name: "BHV", awards: [{ employeeId: 12, expiryDate: "2027-02-06" }] };
  const groups = getCertificateExpiryGroups([forklift, other], employees, { ...period, status: "expiring", certificateTypeId: "fork" });
  assert.equal(groups.length, 1);
  assert.equal(groups[0].certificate, forklift);
  assert.equal(groups[0].rows.length, 8);
  assert.deepEqual(groups[0].rows.map(({ employee }) => employee.name), employees.map(({ name }) => name));
  assert.deepEqual(groups[0].rows.map(({ award }) => award.expiryDate), soon.map(({ expiryDate }) => expiryDate));
  assert.equal(getCertificateExpiryGroups([forklift], employees, { ...period, status: "expired" }).length, 0);
});

test("sorting keeps undated proofs last and demo references use employee numbers", () => {
  const certificate = { id: "one", name: "Certificaattype", awards: [
    { employeeId: "EMP004", expiryDate: null },
    { employeeId: "EMP003", expiryDate: "2027-06-02" },
    { employeeId: "EMP002", expiryDate: "2026-11-05" },
  ] };
  const employees = [{ id: "EMP003", name: "Voorbeeld", databaseId: "7" }];
  const [group] = getCertificateExpiryGroups([certificate], employees, { ...period, sortDirection: "descending", isExample: true });
  assert.deepEqual(group.rows.map(({ employeeId }) => employeeId), ["EMP003", "EMP002", "EMP004"]);
  assert.equal(group.rows[0].employee.name, "Voorbeeld");
  assert.equal(group.rows[1].employee, null);
  const [legacy] = getCertificateExpiryGroups([{ id: "two", name: "Demo", employeeIds: ["EMP003", "EMP003"] }], employees, {
    ...period,
    status: "unknown",
    isExample: true,
  });
  assert.equal(legacy.rows.length, 1);
  assert.equal(legacy.rows[0].employee.name, "Voorbeeld");
});
