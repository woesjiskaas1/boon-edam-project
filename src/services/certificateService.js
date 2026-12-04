// Certificaattypen en medewerkerkoppelingen uit de bestaande PHP-backend.
export async function getCertificates() {
  const [certificatesResponse, linksResponse] = await Promise.all([
    fetch("/api/certificates"),
    fetch("/api/employee_certificates"),
  ]);

  if (!certificatesResponse.ok || !linksResponse.ok) {
    throw new Error("De certificaten konden niet worden opgehaald.");
  }

  const [rows, links] = await Promise.all([
    certificatesResponse.json(),
    linksResponse.json(),
  ]);

  const awardsByType = new Map();
  for (const link of links) {
    const award = certificateAwardFromApi(link);
    const awards = awardsByType.get(award.certificateTypeId) ?? [];
    awards.push(award);
    awardsByType.set(award.certificateTypeId, awards);
  }
  return rows.map((row) => certificateFromApi(row, awardsByType.get(String(row.certificate_type_id))));
}

function certificateFromApi(row, awards = []) {
  return {
    id: String(row.certificate_type_id),
    name: row.name,
    description: row.description ?? "",
    category: row.category ?? "",
    kind: row.kind ?? "certificate",
    validityMonths: row.validity_period_months == null ? null : Number(row.validity_period_months),
    isActive: row.is_active == null ? null : Number(row.is_active) === 1,
    linkedSkills: (row.linked_skills ?? []).map((skill) => ({
      id: String(skill.skill_id),
      name: skill.name,
      escoUri: skill.esco_id ?? "",
      escoTitle: skill.esco_title ?? "",
    })),
    awards,
    employeeIds: [...new Set(awards.map((award) => award.employeeId))],
  };
}

function certificateAwardFromApi(row) {
  return {
    id: row.employee_certificate_id == null ? null : String(row.employee_certificate_id),
    employeeId: String(row.employee_id),
    certificateTypeId: String(row.certificate_type_id),
    certificateNumber: row.certificate_number ?? "",
    issueDate: row.issue_date ?? null,
    expiryDate: row.expiry_date ?? null,
    hasNoExpiry: Number(row.has_no_expiry) === 1,
    issuer: row.issuer ?? "",
  };
}

async function writeCertificateRecord(path, method, message, values) {
  const options = { method, signal: AbortSignal.timeout(30_000) };
  if (values) {
    options.headers = { "Content-Type": "application/json" };
    options.body = JSON.stringify(values);
  }
  let response;
  try {
    response = await fetch(`/api/${path}`, options);
  } catch (cause) {
    throw new Error(message, { cause });
  }
  if (response.status === 204) return null;
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    throw new Error(result?.message || result?.error || message);
  }
  return result;
}

export async function saveCertificateType({ id, name, category, kind, skillIds }) {
  const row = await writeCertificateRecord(id ? `certificates/${id}` : "certificates", id ? "PATCH" : "POST", "Het certificaattype kon niet worden opgeslagen.", {
    name,
    category,
    kind,
    skill_ids: skillIds,
  });
  return certificateFromApi(row);
}

export async function deleteCertificateType(id) {
  await writeCertificateRecord(`certificates/${id}`, "DELETE", "Het certificaattype kon niet worden verwijderd.");
}

export async function saveCertificateAward(award) {
  const row = await writeCertificateRecord(award.id ? `employee_certificates/${award.id}` : "employee_certificates",
    award.id ? "PATCH" : "POST", "De registratie kon niet worden opgeslagen. Controleer het overzicht voordat je opnieuw registreert.", {
      employee_id: award.employeeId,
      certificate_type_id: award.certificateTypeId,
      certificate_number: award.certificateNumber,
      issue_date: award.issueDate,
      expiry_date: award.expiryDate,
      has_no_expiry: award.hasNoExpiry,
      issuer: award.issuer,
    });
  return certificateAwardFromApi(row);
}

async function requestCertificateImport(path, message, payload) {
  let response;
  const options = { signal: AbortSignal.timeout(60_000) };
  if (payload) {
    options.method = "POST";
    options.headers = { "Content-Type": "application/json" };
    options.body = JSON.stringify(payload);
  }
  try {
    response = await fetch(`/api/certificates/import${path}`, options);
  } catch (cause) {
    throw new Error(message, { cause });
  }

  const result = await response.json().catch(() => null);
  if (!response.ok || !result || typeof result !== "object") {
    const error = new Error(typeof result?.message === "string" ? result.message : message);
    error.status = response.status;
    error.payload = result;
    throw error;
  }
  if (payload && (!Array.isArray(result.rows) || typeof result.previewToken !== "string" ||
    ["added", "updated", "skipped", "errors"].some((key) => !Number.isInteger(result.counts?.[key])))) {
    throw new Error(message);
  }
  return result;
}

export async function getCertificateImportCategories() {
  const message = "De certificaatcategorieën konden niet worden opgehaald. Controleer of de API draait en probeer opnieuw.";
  const result = await requestCertificateImport("/categories", message);
  if (!Array.isArray(result.categories) || result.categories.some((category) => typeof category !== "string")) throw new Error(message);
  return result.categories;
}

export function previewCertificateImport({ rows, overwrite }) {
  return requestCertificateImport("/preview", "De importcontrole kon niet worden uitgevoerd. Controleer de verbinding en probeer opnieuw.", { rows, overwrite });
}

export function importCertificates({ rows, overwrite, previewToken }) {
  return requestCertificateImport("", "De server heeft het importresultaat niet bevestigd. Controleer het bestand opnieuw voordat je de import herhaalt.", { rows, overwrite, previewToken });
}
