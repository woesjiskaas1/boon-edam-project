import Button from "../atoms/Button";
import { certificateKinds } from "../../data/certificates";
import { getCertificateDetails } from "../../utils/certificateDetails";

const categoryIcons = new Map([
  ["veiligheid", { tone: "safety", path: "M12 3 4 6v5c0 5 3.5 8 8 10 4.5-2 8-5 8-10V6l-8-3Z M9 12l2 2 4-4" }],
  ["techniek", { tone: "tech", path: "M14 7l3 3 4-4a6 6 0 0 1-7.9 7.9l-6.4 6.4a2.1 2.1 0 0 1-3-3l6.4-6.4A6 6 0 0 1 18 3l-4 4Z" }],
  ["organisatie", { tone: "organization", path: "M8 5H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2 M8 3h8v4H8z M8 12h8 M8 16h8" }],
]);

const defaultIcon = {
  tone: "neutral",
  path: "M5 4h14v16H5z M8 8h8 M8 12h8 M8 16h5",
};

export default function CertificateCard({ certificate, onShowDetails, onShowEmployees, onEdit }) {
  const category = certificate.category?.trim() || "";
  const icon = categoryIcons.get(category.toLocaleLowerCase("nl")) ?? defaultIcon;
  const employeeCount = certificate.employeeIds.length;
  const skills = certificate.linkedSkills?.length ? certificate.linkedSkills :
    (certificate.escoSkills ?? []).map(({ name, uri }) => ({ id: uri, name }));
  const kindLabel = certificate.kind !== "certificate" ? certificateKinds[certificate.kind] : "";
  const details = getCertificateDetails(certificate);
  const description = certificate.description?.trim() || (details.researched ? details.summary : "");

  return (
    <li className="certificate-card">
      <div className="certificate-card-meta">
        <p className="certificate-card-category">{[kindLabel, category || "Zonder categorie"].filter(Boolean).join(" · ")}</p>
        <Button
          className="certificate-card-employees"
          aria-label={`Bekijk medewerkers met ${certificate.name} (${employeeCount})`}
          aria-haspopup="dialog"
          onClick={() => onShowEmployees(certificate)}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M22 21v-2a4 4 0 0 0-3-3.9 M16 3.1a4 4 0 0 1 0 7.8" />
            <circle cx="9" cy="7" r="4" />
          </svg>
          {employeeCount} {employeeCount === 1 ? "medewerker" : "medewerkers"}
        </Button>
      </div>
      <div className="certificate-card-heading">
        <span className="certificate-card-icon" data-tone={icon.tone}>
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
            <path d={icon.path} />
          </svg>
        </span>
        <h2>{certificate.name}</h2>
      </div>
      {description && <p className="certificate-card-description">{description}</p>}
      {skills.length > 0 && (
        <ul className="certificate-skill-list" aria-label="Gekoppelde vaardigheden / skills">
          {skills.map(({ name, id }) => <li className="certificate-skill-chip" key={id}>{name}</li>)}
        </ul>
      )}
      <div className="certificate-card-footer">
        {onEdit && (
          <Button
            className="certificate-card-edit"
            aria-label={`Bewerken: ${certificate.name}`}
            aria-haspopup="dialog"
            onClick={() => onEdit(certificate)}
          >
            Bewerken
          </Button>
        )}
        <Button
          className="certificate-card-details"
          aria-label={`Details van ${certificate.name}`}
          aria-haspopup="dialog"
          onClick={() => onShowDetails(certificate)}
        >
          Details
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
            <path d="M6 18 18 6 M8 6h10v10" />
          </svg>
        </Button>
      </div>
    </li>
  );
}
