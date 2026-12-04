import { useId, useState } from "react";
import Button from "../atoms/Button";
import CertificateAwardDialog from "./CertificateAwardDialog";
import CertificateAwardRecords from "./CertificateAwardRecords";
import { certificateKinds } from "../../data/certificates";
import { getCertificatePeriod } from "../../utils/certificateValidity";

export default function EmployeeCertificates({ employee, certificates, unavailable, onSaveAward }) {
  const titleId = useId();
  const [editor, setEditor] = useState(null);
  const period = getCertificatePeriod();
  const registered = certificates.flatMap((certificate) => {
    const awards = (certificate.awards ?? []).filter((award) => award.employeeId === String(employee.databaseId));
    return awards.length ? [{ certificate, awards }] : [];
  });
  const canRegister = !unavailable && employee.databaseId != null && certificates.length > 0;

  return (
    <section className="employee-detail-card employee-certificates" aria-labelledby={titleId}>
      <header className="employee-certificates-header">
        <h2 id={titleId}>Behaalde certificaten en diploma’s</h2>
        {canRegister && <Button variant="secondary" onClick={() => setEditor({})}>Certificaat registreren</Button>}
      </header>
      {unavailable && <p>De certificaatregistraties konden niet worden opgehaald.</p>}
      {!unavailable && registered.length === 0 && <p>Er zijn nog geen behaalde certificaten of diploma’s geregistreerd.</p>}
      {!unavailable && !canRegister && certificates.length === 0 && <p>Voeg eerst een type toe op de pagina Certificaten.</p>}
      {!unavailable && registered.length > 0 && (
        <ul className="employee-certificate-records">
          {registered.map(({ certificate, awards }) => (
            <li key={certificate.id}>
              <p className="certificate-award-muted">{certificateKinds[certificate.kind] ?? certificateKinds.certificate}</p>
              <h3>{certificate.name}</h3>
              <CertificateAwardRecords
                awards={awards}
                period={period}
                label={`Registratie voor ${certificate.name}`}
                onEdit={(award) => setEditor({ certificate, award })}
              />
            </li>
          ))}
        </ul>
      )}
      {editor && (
        <CertificateAwardDialog
          award={editor.award}
          employee={employee}
          certificate={editor.certificate}
          certificates={certificates}
          onSave={onSaveAward}
          onClose={() => setEditor(null)}
        />
      )}
    </section>
  );
}
