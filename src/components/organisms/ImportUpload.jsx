import { useState } from "react";
import Button from "../atoms/Button";

// Stap 1: een bestand kiezen (slepen of klikken) en uitleg wat er kan.
// fields, examples en notes komen uit de soort import (data/importTypes.js).
export default function ImportUpload({
  fields,
  examples,
  notes,
  isReading,
  error,
  onFile,
  onDownloadTemplate,
  templateHref,
}) {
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
            Kolommen worden automatisch herkend, ook in andere talen (bijv.{" "}
            {examples.map((example, index) => (
              <span key={example}>{index > 0 && ", "}<em>{example}</em></span>
            ))}
            ). Je kunt het daarna nog aanpassen.
          </p>
          <ul className="import-field-list">
            {fields.map((field) => <li key={field.key}>{field.label}</li>)}
          </ul>
          {templateHref && (
            <a className="secondary-button import-template-link" href={templateHref} download>
              Voorbeeldbestand downloaden
            </a>
          )}
        </div>
        <div>
          <h2>Goed om te weten</h2>
          <ul className="import-notes">
            {notes.map((note) => <li key={note}>{note}</li>)}
          </ul>
          {onDownloadTemplate && (
            <Button variant="secondary" onClick={onDownloadTemplate}>
              Voorbeeldbestand downloaden
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
