import { useId, useState } from "react";
import Select from "../atoms/Select";
import {
  certificateStatuses,
  formatCertificateDate,
  formatCertificateExpiry,
  getCertificateExpiryGroups,
  getCertificatePeriod,
} from "../../utils/certificateValidity";
import "../../styles/certificate-expiry.css";

const periods = [1, 3, 6, 12];

export default function CertificateExpiryOverview({ certificates, employees, isExample = false }) {
  const headingId = useId();
  const [certificateTypeId, setCertificateTypeId] = useState("");
  const [months, setMonths] = useState(3);
  const [status, setStatus] = useState("expiring");
  const [sortDirection, setSortDirection] = useState("ascending");
  const period = getCertificatePeriod(months);
  const types = certificates.toSorted((first, second) => first.name.localeCompare(second.name, "nl"));
  const groups = getCertificateExpiryGroups(certificates, employees, {
    ...period,
    certificateTypeId,
    status,
    sortDirection,
    isExample,
  });

  return (
    <section className="certificate-expiry-overview" aria-labelledby={headingId}>
      <header className="certificate-expiry-header">
        <h2 id={headingId}>Vervaloverzicht</h2>
        <p>Bekijk per certificaattype wie in aanmerking komt voor hertraining.</p>
      </header>

      <div className="certificate-expiry-filters" role="group" aria-label="Vervaloverzicht filteren en sorteren">
        <label>
          Certificaattype
          <Select value={certificateTypeId} onChange={(event) => setCertificateTypeId(event.target.value)}>
            <option value="">Alle certificaattypen</option>
            {types.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </Select>
        </label>
        <label>
          Periode
          <Select value={months} onChange={(event) => setMonths(Number(event.target.value))}>
            {periods.map((value) => <option key={value} value={value}>{value} {value === 1 ? "maand" : "maanden"} vooruit</option>)}
          </Select>
        </label>
        <label>
          Status
          <Select value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="all">Alle statussen</option>
            {Object.entries(certificateStatuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </Select>
        </label>
        <label>
          Vervaldatum sorteren
          <Select value={sortDirection} onChange={(event) => setSortDirection(event.target.value)}>
            <option value="ascending">Vroegste eerst</option>
            <option value="descending">Laatste eerst</option>
          </Select>
        </label>
      </div>

      <p className="certificate-expiry-period" role="status">
        <strong>Vooruitblik</strong>{" "}
        <time dateTime={period.today}>{formatCertificateDate(period.today)}</time> tot en met{" "}
        <time dateTime={period.endDate}>{formatCertificateDate(period.endDate)}</time>.
        {" "}Vervaldata binnen deze periode krijgen de status ‘Verloopt binnenkort’.
      </p>
      {groups.length === 0 && <p className="certificates-empty" role="status">Geen medewerkers met deze filters.</p>}
      {groups.map(({ certificate, rows }) => (
        <div className="certificate-expiry-group" key={certificate.id}>
          <header>
            <h3>{certificate.name}</h3>
            <p>{rows.length} {rows.length === 1 ? "medewerker" : "medewerkers"}</p>
          </header>
          <div className="employees-table-container" tabIndex={0} role="region" aria-label={`Medewerkers met ${certificate.name}`}>
            <table className="employees-table certificate-expiry-table" aria-label={`Vervaldata voor ${certificate.name}`}>
              <thead>
                <tr>
                  <th scope="col">Medewerker</th>
                  <th scope="col" aria-sort={sortDirection}>Vervaldatum</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ award, status, employeeId, employee }) => (
                  <tr key={employeeId}>
                    <th scope="row">
                      {employee?.name || `Medewerker ${employeeId}`}
                      <span className="certificate-expiry-employee-id">{employee ? employee.id : "Medewerkergegevens niet beschikbaar"}</span>
                    </th>
                    <td>{formatCertificateExpiry(award)}</td>
                    <td><span className="certificate-expiry-status" data-status={status}>{certificateStatuses[status]}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </section>
  );
}
