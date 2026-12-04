import { certificateStatuses, formatCertificateDate, formatCertificateExpiry, getCertificateStatus } from "../../utils/certificateValidity";
import "../../styles/certificate-awards.css";

export default function CertificateAwardEvidence({ award, period }) {
  const status = getCertificateStatus(award, period);
  return (
    <dl className="certificate-award-evidence">
      <div><dt>Uitgegeven</dt><dd>{formatCertificateDate(award.issueDate)}</dd></div>
      <div><dt>Vervaldatum</dt><dd>{formatCertificateExpiry(award)}</dd></div>
      <div><dt>Geldigheid</dt><dd><span className="certificate-expiry-status" data-status={status}>{certificateStatuses[status]}</span></dd></div>
      {award.certificateNumber && <div><dt>Referentie</dt><dd>{award.certificateNumber}</dd></div>}
      {award.issuer && <div><dt>Uitgegeven door</dt><dd>{award.issuer}</dd></div>}
    </dl>
  );
}
