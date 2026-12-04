import Button from "../atoms/Button";
import CertificateAwardEvidence from "../molecules/CertificateAwardEvidence";
import { getEffectiveCertificateAwards } from "../../utils/certificateValidity";

export default function CertificateAwardRecords({ awards, period, label, onEdit }) {
  const effective = getEffectiveCertificateAwards(awards, period)[0]?.award;
  if (!effective) return <p className="certificate-award-muted">Uitgifte- en vervaldatum onbekend.</p>;

  const otherAwards = awards.filter((award) => award !== effective);
  const renderAward = (award) => (
    <div className="certificate-holder-record">
      <CertificateAwardEvidence award={award} period={period} />
      {onEdit && award.id && (
        <Button className="certificate-card-edit" aria-label={`${label} bewerken${award.certificateNumber ? ` (${award.certificateNumber})` : ""}`}
          onClick={() => onEdit(award)}>
          Bewerken
        </Button>
      )}
    </div>
  );

  return (
    <>
      {renderAward(effective)}
      {otherAwards.length > 0 && (
        <details className="certificate-award-history">
          <summary>Andere registraties ({otherAwards.length})</summary>
          {otherAwards.map((award) => <div key={award.id}>{renderAward(award)}</div>)}
        </details>
      )}
    </>
  );
}
