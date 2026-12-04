import { useEffect, useId, useRef } from "react";
import Button from "../atoms/Button";
import { certificateKinds } from "../../data/certificates";
import { getCertificateDetails } from "../../utils/certificateDetails";

export default function CertificateDetailsDialog({ certificate, onShowEmployees, onClose }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const descriptionId = useId();
  const topicsId = useId();
  const skillsId = useId();
  const sourcesId = useId();
  const details = getCertificateDetails(certificate);
  const employeeCount = certificate.employeeIds.length;
  const skills = certificate.linkedSkills?.length ? certificate.linkedSkills :
    (certificate.escoSkills ?? []).map(({ name, uri }) => ({ id: uri, name, escoUri: uri }));
  const information = [
    { label: "Soort", value: certificateKinds[certificate.kind] ?? certificateKinds.certificate },
    { label: "Doelgroep", value: details.audience },
    { label: "Bewijs en erkenning", value: details.recognition },
    { label: "Geldigheidsinformatie voor dit type", value: certificate.validityMonths == null
      ? details.validity
      : `${certificate.validityMonths} ${certificate.validityMonths === 1 ? "maand" : "maanden"}` },
    { label: "Status van dit type", value: certificate.isActive == null ? "" : certificate.isActive ? "Actief" : "Inactief" },
  ].filter(({ value }) => value);

  useEffect(() => {
    if (!dialogRef.current.open) dialogRef.current.showModal();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="skills-dialog certificate-details-dialog"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onClose={onClose}
    >
      <header className="certificate-details-header">
        <h2 id={titleId}>{certificate.name}</h2>
        <Button
          className="certificate-details-close"
          aria-label="Details sluiten"
          onClick={() => dialogRef.current.close()}
        >
          <span aria-hidden="true">×</span>
        </Button>
      </header>

      <p id={descriptionId} className="certificate-details-summary">{certificate.description?.trim() || details.summary}</p>

      <section className="certificate-details-section" aria-labelledby={skillsId}>
        <h3 id={skillsId}>Gekoppelde vaardigheden / skills</h3>
        {skills.length > 0 ? (
          <ul>
            {skills.map(({ id, name, escoUri, escoTitle }) => (
              <li key={id}>
                {name}
                {/^https?:\/\/data\.europa\.eu\/esco\/skill\/[0-9a-f-]+$/i.test(escoUri ?? "") && (
                  <> · <a href={escoUri} target="_blank" rel="noreferrer" aria-label={`${escoTitle || name} in ESCO`}>ESCO</a></>
                )}
              </li>
            ))}
          </ul>
        ) : <p className="certificate-link-hint">Geen vaardigheden gekoppeld.</p>}
      </section>

      {information.length > 0 && (
        <dl className="certificate-details-info">
          {information.map(({ label, value }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}

      {details.topics.length > 0 && (
        <section className="certificate-details-section certificate-details-topics" aria-labelledby={topicsId}>
          <h3 id={topicsId}>Inhoud</h3>
          <ul>
            {details.topics.map((topic) => <li key={topic}>{topic}</li>)}
          </ul>
        </section>
      )}

      {details.sources.length > 0 && (
        <section className="certificate-details-section certificate-details-sources" aria-labelledby={sourcesId}>
          <h3 id={sourcesId}>Bronnen</h3>
          <ul>
            {details.sources.map(({ label, url }) => (
              <li key={url}>
                <a href={url} target="_blank" rel="noreferrer">{label}</a>
              </li>
            ))}
          </ul>
          {details.reviewedAt && (
            <p className="certificate-details-reviewed">
              Informatie gecontroleerd op {new Intl.DateTimeFormat("nl-NL", {
                dateStyle: "long",
                timeZone: "UTC",
              }).format(new Date(details.reviewedAt))}.
            </p>
          )}
        </section>
      )}

      <div className="skills-dialog-actions">
        <Button
          variant="secondary"
          aria-haspopup="dialog"
          onClick={() => onShowEmployees(certificate)}
        >
          {employeeCount} {employeeCount === 1 ? "medewerker" : "medewerkers"}
        </Button>
        <Button variant="secondary" onClick={() => dialogRef.current.close()}>Sluiten</Button>
      </div>
    </dialog>
  );
}
