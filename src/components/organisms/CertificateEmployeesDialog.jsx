import { useEffect, useId, useRef, useState } from "react";
import Button from "../atoms/Button";
import CertificateAwardDialog from "./CertificateAwardDialog";
import CertificateAwardRecords from "./CertificateAwardRecords";
import { getCertificateEmployees } from "../../utils/certificateEmployees";
import { getCertificatePeriod } from "../../utils/certificateValidity";

export default function CertificateEmployeesDialog({ certificate, employees, isExample, onSaveAward, onClose }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const descriptionId = useId();
  const [editor, setEditor] = useState(null);
  const holders = getCertificateEmployees(certificate, employees, isExample);
  const period = getCertificatePeriod();
  const awardsByEmployee = new Map();
  for (const award of certificate.awards ?? []) {
    const employeeId = String(award.employeeId);
    const items = awardsByEmployee.get(employeeId) ?? [];
    items.push(award);
    awardsByEmployee.set(employeeId, items);
  }
  const canRegister = !isExample && employees.some((employee) => employee.databaseId != null);

  useEffect(() => {
    if (!dialogRef.current.open) dialogRef.current.showModal();
  }, []);

  return (
    <>
      <dialog
        ref={dialogRef}
        className="skills-dialog certificate-employees-dialog"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onClose={onClose}
      >
        <header className="certificate-employees-header">
          <h2 id={titleId}>Medewerkers met {certificate.name}</h2>
          <Button
            className="certificate-employees-close"
            aria-label="Pop-up sluiten"
            onClick={() => dialogRef.current.close()}
          >
            <span aria-hidden="true">×</span>
          </Button>
        </header>
        <p id={descriptionId} className="certificate-employees-description">
          {holders.length === 0
            ? "Er zijn nog geen medewerkers met een registratie voor dit type."
            : `${holders.length} ${holders.length === 1 ? "medewerker heeft" : "medewerkers hebben"} een registratie voor dit type.`}
          {isExample && " Dit zijn fictieve demomedewerkers."}
        </p>

        {holders.length > 0 && (
          <ul className="certificate-employees-list" aria-label="Medewerkers met een registratie voor dit type">
            {holders.map(({ id, employee }) => (
                <li key={id} className="certificate-holder">
                  <div className="certificate-holder-heading">
                    <div className="certificate-employees-details">
                      <strong>{employee?.name || `Medewerker ${id}`}</strong>
                      <span>{employee ? employee.role || "Geen rol vastgelegd" : "Medewerkergegevens niet beschikbaar"}</span>
                    </div>
                    <span className="certificate-employees-number">{employee?.id || id}</span>
                  </div>
                  <CertificateAwardRecords
                    awards={awardsByEmployee.get(id) ?? []}
                    period={period}
                    label={`Registratie van ${employee?.name ?? id}`}
                    onEdit={isExample ? undefined : (award) => setEditor({ award, employee })}
                  />
                </li>
            ))}
          </ul>
        )}

        {!canRegister && !isExample && <p className="certificate-award-muted">Er zijn geen medewerkers beschikbaar om een certificaat te registreren.</p>}
        <div className="skills-dialog-actions">
          <Button variant="secondary" onClick={() => dialogRef.current.close()}>Sluiten</Button>
          {canRegister && <Button variant="primary" onClick={() => setEditor({})}>Behaald certificaat registreren</Button>}
        </div>
      </dialog>
      {editor && (
        <CertificateAwardDialog
          award={editor.award}
          employee={editor.employee}
          certificate={certificate}
          employees={employees}
          onSave={onSaveAward}
          onClose={() => setEditor(null)}
        />
      )}
    </>
  );
}
