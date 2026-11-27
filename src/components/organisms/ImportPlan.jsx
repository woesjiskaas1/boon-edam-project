import Button from "../atoms/Button";
import Select from "../atoms/Select";
import importTypes from "../../data/importTypes";
import { analyseSheet, buildQueue, IMPORT_ORDER, TYPE_LABELS } from "../../utils/importDetect";

// Algemeen importeren, stap "Overzicht": per tabblad wat het portaal denkt
// dat erin staat. Je kunt het per tabblad wijzigen of overslaan.
// Onderaan zie je in welke volgorde alles straks wordt geïmporteerd.
export default function ImportPlan({ fileName, plan, createMissing, onTypeChange, onCreateMissingChange, onBack, onStart }) {
  const queue = buildQueue(plan, createMissing);
  const hasEmployees = plan.some((item) => item.type === "employees");

  // De kolommen die we herkennen voor de gekozen soort, bijv. "Voornaam, E-mailadres".
  const recognizedFields = (item) => {
    if (!item.type) return "";
    const labels = Object.fromEntries(importTypes[item.type].fields.map((field) => [field.key, field.label]));
    const fields = analyseSheet(item.sheet, item.type).mapping.map((column) => column.field).filter(Boolean);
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
            {plan.map((item, index) => (
              <tr key={item.sheet.name}>
                <td><strong>{item.sheet.name}</strong></td>
                <td className="roles-muted">{Math.max(0, item.sheet.rows.length - 1)}</td>
                <td className="import-examples">{recognizedFields(item) || "–"}</td>
                <td>
                  <Select
                    className="roles-sort"
                    value={item.type}
                    onChange={(event) => onTypeChange(index, event.target.value)}
                    aria-label={`Soort voor tabblad ${item.sheet.name}`}
                  >
                    <option value="">Overslaan</option>
                    {IMPORT_ORDER.map((type) => <option key={type} value={type}>{TYPE_LABELS[type]}</option>)}
                  </Select>
                </td>
              </tr>
            ))}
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
          Wat later komt, heeft het eerdere nodig: rollen gebruiken skills, medewerkers gebruiken
          landen, rollen en skills. Elk tabblad controleer je apart voordat er iets wordt opgeslagen.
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
        <Button variant="primary" onClick={onStart} disabled={queue.length === 0}>
          Start met {queue.length > 0 ? TYPE_LABELS[queue[0].type].toLowerCase() : "importeren"}
        </Button>
      </div>
    </div>
  );
}
