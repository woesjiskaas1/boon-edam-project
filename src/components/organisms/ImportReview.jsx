import { useState } from "react";
import Button from "../atoms/Button";
import Select from "../atoms/Select";
import Pagination from "../molecules/Pagination";

const ROWS_PER_PAGE = 25;

const STATUS = {
  ok: { label: "Klaar", className: "is-ok" },
  warning: { label: "Let op", className: "is-warning" },
  duplicate: { label: "Bestaat al", className: "is-duplicate" },
  error: { label: "Fout", className: "is-error" },
};

const UNRESOLVED_TITLES = {
  country: "Onbekende landen (verplicht om te koppelen)",
  location: "Onbekende vestigingen",
  role: "Onbekende rollen",
  skill: "Onbekende skills",
};

// Stap 3: alles controleren vóór het opslaan.
// - Bovenaan: waarden die het portaal niet kent. Eén keer koppelen geldt
//   voor alle rijen met dezelfde waarde.
// - Daaronder: elke rij met status en wat er mis is.
export default function ImportReview({
  rows,
  unresolved,
  options,
  choices,
  remember,
  selected,
  onChoice,
  onRememberChange,
  onToggleRow,
  onBack,
  onImport,
}) {
  const [filter, setFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);

  const counts = { ok: 0, warning: 0, duplicate: 0, error: 0 };
  for (const row of rows) counts[row.status] += 1;

  const visible = rows.filter((row) => filter === "all" || row.status === filter);
  const totalPages = Math.max(1, Math.ceil(visible.length / ROWS_PER_PAGE));
  const page = Math.min(currentPage, totalPages);
  const startIndex = (page - 1) * ROWS_PER_PAGE;
  const pageRows = visible.slice(startIndex, startIndex + ROWS_PER_PAGE);
  const selectedCount = rows.filter((row) => selected.has(row.line)).length;

  const unresolvedKinds = Object.keys(UNRESOLVED_TITLES).filter((kind) => unresolved[kind].size > 0);

  return (
    <div className="import-step">
      {/* Samenvatting, ook als filter te gebruiken */}
      <div className="import-summary" role="group" aria-label="Filter op status">
        <Button className={`import-chip${filter === "all" ? " is-active" : ""}`} onClick={() => { setFilter("all"); setCurrentPage(1); }}>
          Alles <strong>{rows.length}</strong>
        </Button>
        {Object.entries(STATUS).map(([status, info]) => (
          <Button
            key={status}
            className={`import-chip ${info.className}${filter === status ? " is-active" : ""}`}
            onClick={() => { setFilter(status); setCurrentPage(1); }}
          >
            {info.label} <strong>{counts[status]}</strong>
          </Button>
        ))}
      </div>

      {/* Onbekende waarden koppelen */}
      {unresolvedKinds.length > 0 && (
        <section className="content-card import-unresolved" aria-labelledby="import-unresolved-title">
          <h2 id="import-unresolved-title">Koppel onbekende waarden</h2>
          <p>
            Deze waarden staan in het bestand, maar het portaal kent ze niet. Kies waar ze bij
            horen. In andere landen heten dingen vaak anders: kijk dus goed of het echt hetzelfde is.
          </p>

          {unresolvedKinds.map((kind) => (
            <div key={kind} className="import-unresolved-group">
              <h3>{UNRESOLVED_TITLES[kind]}</h3>
              <ul>
                {[...unresolved[kind].values()].map((entry) => (
                  <li key={entry.key}>
                    <span>
                      "{entry.label}" <span className="roles-muted">({entry.count} {entry.count === 1 ? "rij" : "rijen"})</span>
                    </span>
                    <Select
                      className="roles-sort"
                      value={choices[kind]?.[entry.key] ?? ""}
                      onChange={(event) => onChoice(kind, entry.key, event.target.value)}
                      aria-label={`Koppel ${entry.label}`}
                    >
                      <option value="">Kies...</option>
                      {kind !== "country" && <option value="ignore">Negeren</option>}
                      {options[kind](entry.key).map((option) => (
                        <option key={option.value} value={option.value}>{option.label}</option>
                      ))}
                    </Select>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <label className="import-remember">
            <input type="checkbox" checked={remember} onChange={(event) => onRememberChange(event.target.checked)} />
            Onthoud deze koppelingen voor de volgende import
          </label>
        </section>
      )}

      {/* Alle rijen */}
      <div className="employees-table-container">
        <table className="employees-table import-review-table">
          <thead>
            <tr>
              <th scope="col"><span className="roles-visually-hidden">Importeren</span></th>
              <th scope="col">Rij</th>
              <th scope="col">Naam</th>
              <th scope="col">E-mail</th>
              <th scope="col">Land / vestiging</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {pageRows.map((row) => {
              const name = [row.firstName, row.middleName, row.lastName].filter(Boolean).join(" ");
              return (
                <tr key={row.line} className={STATUS[row.status].className}>
                  <td>
                    <input
                      type="checkbox"
                      checked={selected.has(row.line)}
                      disabled={row.status === "error"}
                      onChange={() => onToggleRow(row.line)}
                      aria-label={`Rij ${row.line} importeren`}
                    />
                  </td>
                  <td className="roles-muted">{row.line}</td>
                  <td>{name || <span className="roles-muted">–</span>}</td>
                  <td>{row.email || <span className="roles-muted">–</span>}</td>
                  <td>
                    {row.country || <span className="roles-muted">–</span>}
                    {row.location && <span className="roles-description">{row.location}</span>}
                  </td>
                  <td>
                    <span className={`import-status ${STATUS[row.status].className}`}>{STATUS[row.status].label}</span>
                    {row.messages.length > 0 && (
                      <ul className="import-messages">
                        {row.messages.map((message) => <li key={message}>{message}</li>)}
                      </ul>
                    )}
                  </td>
                </tr>
              );
            })}
            {pageRows.length === 0 && (
              <tr><td colSpan="6" className="roles-muted">Geen rijen met deze status.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <Pagination currentPage={page} totalPages={totalPages} onPageChange={setCurrentPage}>
        {visible.length === 0 ? "Geen rijen" : `Rijen ${startIndex + 1}–${startIndex + pageRows.length} van ${visible.length}`}
      </Pagination>

      <div className="form-actions">
        <Button variant="secondary" onClick={onBack}>Terug naar kolommen</Button>
        <Button variant="primary" onClick={onImport} disabled={selectedCount === 0}>
          {selectedCount} {selectedCount === 1 ? "medewerker" : "medewerkers"} importeren
        </Button>
      </div>
    </div>
  );
}
