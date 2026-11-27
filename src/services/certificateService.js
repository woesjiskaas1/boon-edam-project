import { sendJson } from "./employeeService.js";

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

  // "Verwijderde" certificaten staan op is_active = 0; die tonen we niet.
  return rows.filter((row) => row.is_active !== 0 && row.is_active !== false).map((row) => ({
    id: String(row.certificate_type_id),
    name: row.name,
    description: row.description ?? "",
    category: row.category ?? "",
    // Eén medewerker kan meerdere exemplaren van hetzelfde certificaat hebben.
    employeeIds: [...new Set(links
      .filter((link) => String(link.certificate_type_id) === String(row.certificate_type_id))
      .map((link) => String(link.employee_id)))],
  }));
}

// De velden die de backend verwacht. employee_ids = database-nummers van de
// medewerkers die dit certificaat hebben.
function toDatabase(certificate) {
  return {
    name: certificate.name,
    category: certificate.category || null,
    description: certificate.description || null,
    employee_ids: (certificate.employeeIds ?? []).map(Number).filter(Boolean),
  };
}

// POST: nieuw certificaat. Geeft het certificaat terug met het id uit de database.
export async function createCertificate(certificate) {
  const row = await sendJson("POST", "/api/certificates", toDatabase(certificate));
  return { ...certificate, id: String(row.certificate_type_id) };
}

// PATCH: certificaat wijzigen (ook wie het heeft).
export async function updateCertificate(certificate) {
  await sendJson("PATCH", `/api/certificates/${certificate.id}`, toDatabase(certificate));
  return certificate;
}

// DELETE: certificaat uitzetten. Behaalde certificaten van medewerkers blijven bewaard.
export async function deleteCertificate(certificateId) {
  await sendJson("DELETE", `/api/certificates/${certificateId}`);
}
