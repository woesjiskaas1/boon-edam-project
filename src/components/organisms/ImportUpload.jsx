import { useState } from "react";
import Button from "../atoms/Button";
import { IMPORT_FIELDS } from "../../data/importAliases";

// Stap 1: een bestand kiezen (slepen of klikken) en uitleg wat er kan.
export default function ImportUpload({ isReading, error, onFile, onDownloadTemplate }) {
  const [isDragging, setIsDragging] = useState(false);

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) onFile(file);
  };

  return (
    <div className="import-step">
      <label
        className={`import-dropzone${isDragging ? " is-dragging" : ""}`}
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
      >
        <input
          type="file"
          className="import-file-input"
          accept=".csv,.txt,.tsv,.xlsx"
          onChange={(event) => event.target.files?.[0] && onFile(event.target.files[0])}
          disabled={isReading}
        />
        <span className="import-dropzone-icon" aria-hidden="true">⇪</span>
        <strong>{isReading ? "Bestand lezen..." : "Sleep een bestand hierheen of klik om te kiezen"}</strong>
        <span>Excel (.xlsx) of CSV (.csv / .txt), maximaal 10 MB</span>
      </label>

      {error && <p className="form-error" role="alert">{error}</p>}

      <div className="import-help">
        <div>
          <h2>Wat herkent het portaal?</h2>
          <p>
            Kolommen worden automatisch herkend, ook in andere talen (bijv. <em>Vorname</em>,{" "}
            <em>Prénom</em>, <em>First name</em>). Je kunt het daarna nog aanpassen.
          </p>
          <ul className="import-field-list">
            {IMPORT_FIELDS.map((field) => <li key={field.key}>{field.label}</li>)}
          </ul>
        </div>
        <div>
          <h2>Goed om te weten</h2>
          <ul className="import-notes">
            <li>Verplicht per medewerker: voornaam, achternaam, e-mailadres en land.</li>
            <li>Landen mogen in elke taal of als landcode (DE, Deutschland, Allemagne, 德国).</li>
            <li>Meerdere rollen of skills in één cel scheid je met ; of ,</li>
            <li>
              Gevoelige kolommen zoals geboortedatum, BSN, adres of salaris worden
              altijd genegeerd en nooit opgeslagen.
            </li>
            <li>Er wordt niets opgeslagen voordat je alles hebt gecontroleerd.</li>
          </ul>
          <Button variant="secondary" onClick={onDownloadTemplate}>
            Voorbeeldbestand downloaden
          </Button>
        </div>
      </div>
    </div>
  );
}
