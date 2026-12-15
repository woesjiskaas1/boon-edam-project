import Button from "../atoms/Button";
import Select from "../atoms/Select";
import importTypes from "../../data/importTypes";
import { analyseSheet, buildQueue, IMPORT_ORDER, TYPE_LABELS } from "../../utils/importDetect";

// Algemeen importeren, stap "Overzicht": per tabblad wat het portaal denkt
// dat erin staat. Je kunt het per tabblad wijzigen of overslaan.
// Onderaan zie je in welke volgorde alles straks wordt geïmporteerd.
export default function ImportPlan({ fileName, plan, createMissing, onTypeChange, onCreateMissingChange, onBack, onStart, onImportAll }) {
  const queue = buildQueue(plan, createMissing);
  const hasEmployees = plan.some((item) => item.type === "employees");

  // De kolommen die we herkennen voor de gekozen soort, bijv. "Voornaam, E-mailadres".
  const recognizedFields = (type, mapping) => {
    const labels = Object.fromEntries(importTypes[type].fields.map((field) => [field.key, field.label]));
    const fields = mapping.map((column) => column.field).filter(Boolean);
    return [...new Set(fields)].map((field) => labels[field]).join(", ");
  };

  return (
    <div className="import-step">
      <p className="import-file-info"><strong>{fileName}</strong> · {plan.length} {plan.length === 1 ? "tabblad" : "tabbladen"}</p>

      <div className="employees-table-container">
        <table className="employees-table import-mapping-table">
          <thead>
            <tr>
              <th scope="col">Tabblad</th>
              <th scope="col">Rijen</th>
              <th scope="col">Herkende kolommen</th>
              <th scope="col">Importeren als</th>
            </tr>
          </thead>
          <tbody>
            {plan.map(({ sheet, type }, index) => {
              const analysis = type ? analyseSheet(sheet, type) : null;
              const fields = analysis && recognizedFields(type, analysis.mapping);
              return (
                <tr key={sheet.name}>
                  <td><strong>{sheet.name}</strong></td>
                  <td className="roles-muted">{analysis ? Math.max(0, sheet.rows.length - analysis.headerIndex - 1) : "–"}</td>
                  <td className="import-examples">
                    {fields || "–"}
                    {analysis?.mappingProblems.map((problem) => <div key={problem}>{problem}</div>)}
                  </td>
                  <td>
                    <Select
                      className="roles-sort"
                      value={type}
                      onChange={(event) => onTypeChange(index, event.target.value)}
                      aria-label={`Soort voor tabblad ${sheet.name}`}
                    >
                      <option value="">Overslaan</option>
                      {IMPORT_ORDER.map((kind) => <option key={kind} value={kind}>{TYPE_LABELS[kind]}</option>)}
                    </Select>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {hasEmployees && (
        <label className="import-remember">
          <input type="checkbox" checked={createMissing} onChange={(event) => onCreateMissingChange(event.target.checked)} />
          Rollen en skills uit de medewerkerslijst die nog niet bestaan, eerst aanmaken
        </label>
      )}

      <section className="content-card import-order" aria-labelledby="import-order-title">
        <h2 id="import-order-title">Volgorde van importeren</h2>
        <p className="roles-muted">
          Met <strong>Alles importeren</strong> sla je de gekozen tabbladen in deze volgorde op.
          Rijen met fouten of onherkende koppelingen worden overgeslagen en staan in het resultaat.
          Kies <strong>Per tabblad controleren</strong> om kolommen of koppelingen aan te passen.
        </p>
        {queue.length === 0 ? (
          <p>Er is niets om te importeren. Kies bij minstens één tabblad wat erin staat.</p>
        ) : (
          <ol>
            {queue.map((item) => (
              <li key={`${item.type}-${item.sheet.name}`}>
                <strong>{TYPE_LABELS[item.type]}</strong>{" "}
                {item.generated
                  ? <>die in tabblad "{item.source}" staan <span className="roles-muted">(alleen wat nog niet bestaat)</span></>
                  : `uit tabblad "${item.sheet.name}"`}
              </li>
            ))}
          </ol>
        )}
      </section>

      <div className="form-actions">
        <Button variant="secondary" onClick={onBack}>Ander bestand</Button>
        <Button variant="secondary" onClick={onStart} disabled={queue.length === 0}>
          Per tabblad controleren
        </Button>
        <Button variant="primary" onClick={onImportAll} disabled={queue.length === 0}>
          Alles importeren
        </Button>
      </div>
    </div>
  );
}
