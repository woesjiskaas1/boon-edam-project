import Button from "../atoms/Button";
import Select from "../atoms/Select";

// Stap 2: per kolom uit het bestand kiezen welk veld het is.
// headerIndex -1 betekent: het bestand heeft geen kolomnamen.
export default function ImportColumnMapping({
  fields,
  usesNameOrder,
  fileName,
  sheets,
  sheetIndex,
  headerIndex,
  rows,
  mapping,
  nameOrder,
  problems,
  onSheetChange,
  onHeaderChange,
  onFieldChange,
  onNameOrderChange,
  backLabel = "Ander bestand",
  onBack,
  onNext,
}) {
  // Zonder kolomnamen heten de kolommen "Kolom 1", "Kolom 2"...
  const headers = headerIndex >= 0 ? rows[headerIndex] ?? [] : (rows[0] ?? []).map(() => "");
  const examples = rows.slice(headerIndex + 1, headerIndex + 4);
  const usesFullName = usesNameOrder && mapping.some((column) => column.field === "fullName");

  return (
    <div className="import-step">
      <div className="import-file-info">
        <span><strong>{fileName}</strong> · {Math.max(0, rows.length - headerIndex - 1)} rijen</span>
        {sheets.length > 1 && (
          <Select
            className="roles-sort"
            value={sheetIndex}
            onChange={(event) => onSheetChange(Number(event.target.value))}
            aria-label="Kies een tabblad"
          >
            {sheets.map((sheet, index) => (
              <option key={sheet.name} value={index}>Tabblad: {sheet.name}</option>
            ))}
          </Select>
        )}
        <Select
          className="roles-sort"
          value={headerIndex}
          onChange={(event) => onHeaderChange(Number(event.target.value))}
          aria-label="Op welke rij staan de kolomnamen?"
        >
          <option value={-1}>Geen kolomnamen (de eerste rij is al een gegeven)</option>
          {rows.slice(0, 10).map((row, index) => (
            <option key={index} value={index}>
              Kolomnamen staan op rij {index + 1}: {row.slice(0, 3).join(", ")}
            </option>
          ))}
        </Select>
      </div>

      <div className="employees-table-container">
        <table className="employees-table import-mapping-table">
          <thead>
            <tr>
              <th scope="col">Kolom in het bestand</th>
              <th scope="col">Voorbeelden</th>
              <th scope="col">Importeren als</th>
            </tr>
          </thead>
          <tbody>
            {headers.map((header, columnIndex) => {
              const column = mapping[columnIndex] ?? { field: "", sensitive: false };
              return (
                <tr key={columnIndex} className={column.sensitive ? "is-sensitive" : ""}>
                  <td>
                    <strong>{header || `Kolom ${columnIndex + 1}`}</strong>
                  </td>
                  <td className="import-examples">
                    {examples.map((row) => row[columnIndex]).filter(Boolean).join(" · ") || "–"}
                  </td>
                  <td>
                    {column.sensitive ? (
                      <span className="import-sensitive">Niet importeren (privacy)</span>
                    ) : (
                      <Select
                        className="roles-sort"
                        value={column.field}
                        onChange={(event) => onFieldChange(columnIndex, event.target.value)}
                        aria-label={`Veld voor kolom ${header}`}
                      >
                        <option value="">Niet importeren</option>
                        {fields.map((field) => (
                          <option key={field.key} value={field.key}>{field.label}</option>
                        ))}
                      </Select>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {usesFullName && (
        <label className="form-field import-name-order">
          Volgorde in de volledige naam
          <Select value={nameOrder} onChange={(event) => onNameOrderChange(event.target.value)}>
            <option value="first-last">Voornaam eerst (bijv. "Anna Müller")</option>
            <option value="last-first">Achternaam eerst (bijv. China, Hongarije: "Wang Wei")</option>
          </Select>
          <span className="form-hint">
            "Achternaam, Voornaam" met een komma en Chinese tekens zonder spatie worden altijd goed gesplitst.
          </span>
        </label>
      )}

      {problems.length > 0 && (
        <ul className="import-problems" role="alert">
          {problems.map((problem) => <li key={problem}>{problem}</li>)}
        </ul>
      )}

      <div className="form-actions">
        <Button variant="secondary" onClick={onBack}>{backLabel}</Button>
        <Button variant="primary" onClick={onNext} disabled={problems.length > 0}>
          Volgende: controleren
        </Button>
      </div>
    </div>
  );
}
