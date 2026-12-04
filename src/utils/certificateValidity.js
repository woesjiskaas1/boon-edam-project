export const certificateStatuses = {
  valid: "Geldig",
  expiring: "Verloopt binnenkort",
  expired: "Verlopen",
  unknown: "Geldigheid onbekend",
  "no-expiry": "Geen vervaldatum",
};

const amsterdamDay = new Intl.DateTimeFormat("nl-NL", {
  timeZone: "Europe/Amsterdam",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const displayDate = new Intl.DateTimeFormat("nl-NL", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
  year: "numeric",
});

function parseDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
}

export function getCertificateToday(now = new Date()) {
  const { year, month, day } = Object.fromEntries(amsterdamDay.formatToParts(now).map(({ type, value }) => [type, value]));
  return `${year}-${month}-${day}`;
}

export function getCertificatePeriod(months = 3, today = getCertificateToday()) {
  const end = parseDate(today);
  if (!end || !Number.isInteger(months) || months < 0) throw new RangeError("Ongeldige certificaatperiode.");

  const day = end.getUTCDate();
  end.setUTCMonth(end.getUTCMonth() + months, 1);
  const lastDay = new Date(end);
  lastDay.setUTCMonth(lastDay.getUTCMonth() + 1, 0);
  end.setUTCDate(Math.min(day, lastDay.getUTCDate()));
  return { today, endDate: end.toISOString().slice(0, 10) };
}

export function formatCertificateDate(value) {
  const date = parseDate(value);
  return date ? displayDate.format(date) : "Onbekend";
}

export function getCertificateStatus(award, { today = getCertificateToday(), endDate = getCertificatePeriod(3, today).endDate } = {}) {
  const issueDate = parseDate(award.issueDate) ? award.issueDate : null;
  if (issueDate && issueDate > today) return "unknown";
  if (award.hasNoExpiry === true) return "no-expiry";
  if (!parseDate(award.expiryDate) || (issueDate && award.expiryDate < issueDate)) return "unknown";
  if (award.expiryDate < today) return "expired";
  return award.expiryDate <= endDate ? "expiring" : "valid";
}

export function formatCertificateExpiry(award) {
  return award.hasNoExpiry === true ? "Geen vervaldatum" : formatCertificateDate(award.expiryDate);
}

function evidence(award, period) {
  const status = getCertificateStatus(award, period);
  const issueDate = parseDate(award.issueDate) ? award.issueDate : "";
  const expiryDate = parseDate(award.expiryDate) ? award.expiryDate : "";
  const coversToday = status === "valid" || status === "expiring";
  let rank = 0;
  if (status === "no-expiry") rank = 2;
  else if (coversToday) rank = 1;
  else if (issueDate > period.today) rank = -1;
  return { award, status, rank, issueDate, expiryDate };
}

function newerEvidence(first, second) {
  if (first.rank !== second.rank) return first.rank > second.rank;
  // Lopende bewijzen beschermen tot de verste vervaldatum. Zonder dekking is de
  // recentste uitgifte leidend, met de vervaldatum als terugval bij ontbrekende uitgifte.
  if (first.rank === 1 && first.expiryDate !== second.expiryDate) return first.expiryDate > second.expiryDate;
  const firstDate = first.issueDate || first.expiryDate;
  const secondDate = second.issueDate || second.expiryDate;
  return firstDate === secondDate ? first.expiryDate > second.expiryDate : firstDate > secondDate;
}

// Selecteer per medewerker één actueel bewijs binnen dit certificaattype.
export function getEffectiveCertificateAwards(awards, { today = getCertificateToday(), endDate = getCertificatePeriod(3, today).endDate } = {}) {
  const bestByEmployee = new Map();
  for (const award of awards) {
    if (award.employeeId == null || award.employeeId === "") continue;
    const employeeId = String(award.employeeId);
    const current = bestByEmployee.get(employeeId);
    const candidate = evidence(award, { today, endDate });
    if (!current || newerEvidence(candidate, current)) bestByEmployee.set(employeeId, candidate);
  }
  return Array.from(bestByEmployee.values(), ({ award, status }) => ({ award, status }));
}

function compareExpiry(first, second, direction) {
  if (!first || !second) return Number(!first) - Number(!second);
  return (first < second ? -1 : Number(first > second)) * direction;
}

const dateForSort = ({ award, status }) => status !== "no-expiry" && parseDate(award.expiryDate) ? award.expiryDate : "";

export function getCertificateExpiryGroups(certificates, employees, {
  today = getCertificateToday(),
  endDate = getCertificatePeriod(3, today).endDate,
  certificateTypeId = "",
  status = "all",
  sortDirection = "ascending",
  isExample = false,
} = {}) {
  const employeeKey = isExample ? "id" : "databaseId";
  const employeesById = new Map(employees
    .filter((employee) => employee[employeeKey] != null && employee[employeeKey] !== "")
    .map((employee) => [String(employee[employeeKey]), employee]));
  const direction = sortDirection === "descending" ? -1 : 1;
  const groups = [];

  for (const certificate of certificates) {
    if (certificateTypeId && String(certificate.id) !== String(certificateTypeId)) continue;
    const awards = certificate.awards ?? (certificate.employeeIds ?? []).map((employeeId) => ({ employeeId }));
    const rows = getEffectiveCertificateAwards(awards, { today, endDate })
      .filter((row) => status === "all" || row.status === status)
      .map((row) => {
        const employeeId = String(row.award.employeeId);
        return { ...row, employeeId, employee: employeesById.get(employeeId) ?? null };
      })
      .sort((first, second) => compareExpiry(dateForSort(first), dateForSort(second), direction) ||
        (first.employee?.name || first.employeeId).localeCompare(second.employee?.name || second.employeeId, "nl", { numeric: true }));

    if (rows.length) groups.push({ certificate, rows });
  }

  return groups.sort((first, second) => compareExpiry(dateForSort(first.rows[0]), dateForSort(second.rows[0]), direction) ||
    first.certificate.name.localeCompare(second.certificate.name, "nl"));
}
