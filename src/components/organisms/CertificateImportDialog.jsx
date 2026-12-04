import { useEffect, useId, useRef, useState } from "react";
import Button from "../atoms/Button";
import Select from "../atoms/Select";
import {
  getCertificateImportCategories,
  importCertificates,
  previewCertificateImport,
} from "../../services/certificateService";
import {
  certificateImportFields,
  getUnknownCertificateCategories,
  mapCertificateRows,
  maxCertificateImportRows,
  parseCertificateCsv,
  suggestCertificateMapping,
} from "../../utils/certificateImport";
import "../../styles/certificate-import.css";

const maxFileSize = 2 * 1024 * 1024;
const steps = ["Bestand kiezen", "Kolommen koppelen", "Controleren", "Resultaat"];
const actions = { add: "Toevoegen", update: "Bijwerken", skip: "Overslaan", error: "Fout" };
const completedActions = { add: "Toegevoegd", update: "Bijgewerkt", skip: "Overgeslagen", error: "Fout" };
const fieldLabels = Object.fromEntries(certificateImportFields.map(({ key, label }) => [key, label]));

function CertificateFileStep({ file, busy, onSelect }) {
  const fileInput = useRef(null);
  const [dragging, setDragging] = useState(false);

  return (
    <>
      <p>Gebruik een CSV-bestand (UTF-8) met komma’s of puntkomma’s, maximaal 2 MiB en {maxCertificateImportRows} gegevensrijen.</p>
      <div
        className="certificate-import-dropzone"
        data-dragging={dragging}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(!busy);
          event.dataTransfer.dropEffect = busy ? "none" : "copy";
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false);
        }}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          if (!busy) onSelect(event.dataTransfer.files);
        }}
      >
        <p>Sleep één CSV-bestand naar dit vak of kies het op je apparaat.</p>
        <input
          ref={fileInput}
          type="file"
          accept=".csv,text/csv"
          hidden
          onChange={(event) => {
            onSelect(event.target.files);
            event.target.value = "";
          }}
        />
        <Button variant="secondary" disabled={busy} onClick={() => fileInput.current.click()}>
          {file ? "Ander bestand kiezen" : "Bestand kiezen"}
        </Button>
        {file && <p className="certificate-import-file" role="status">{file.name} · {file.rows.length} gegevensrijen</p>}
      </div>
      <p><a href={`${import.meta.env.BASE_URL}data/certificaten-voorbeeld.csv`} download>Voorbeeldbestand (.csv) downloaden</a></p>
    </>
  );
}

function CertificateMappingStep({ file, mapping, onMap, categories, unknownCategories, overrides, onResolve }) {
  const mappedColumns = new Set(Object.values(mapping));

  return (
    <>
      <p>Kies per certificaatveld een kolom uit <strong>{file.name}</strong>. De naam is verplicht. Bij bijwerken blijven velden zonder kolomkoppeling behouden.</p>
      <div className="certificate-import-table-wrap" tabIndex={0} role="region" aria-label="Kolomkoppelingen">
        <table className="certificate-import-table">
          <thead>
            <tr><th scope="col">Certificaatveld</th><th scope="col">Bestandskolom</th><th scope="col">Voorbeeldwaarde</th></tr>
          </thead>
          <tbody>
            {certificateImportFields.map(({ key, label, required }) => {
              const column = mapping[key];
              const sample = column === undefined ? "" : file.rows.find(({ cells }) => cells[column]?.trim())?.cells[column];
              return (
                <tr key={key}>
                  <th scope="row">{label}{required && <span className="certificate-import-field-note">Verplicht</span>}</th>
                  <td>
                    <Select
                      aria-label={`Bestandskolom voor ${label}`}
                      value={column ?? ""}
                      onChange={(event) => onMap(key, event.target.value)}
                    >
                      <option value="">Geen kolom koppelen</option>
                      {file.headers.map((header, index) => (
                        <option key={index} value={index} disabled={column !== index && mappedColumns.has(index)}>
                          {index + 1}. {header || "Kolom zonder naam"}
                        </option>
                      ))}
                    </Select>
                  </td>
                  <td>{sample || "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {unknownCategories.length > 0 && (
        <section className="certificate-import-categories">
          <h4>Onbekende categorieën</h4>
          <p>Kies voor elke onbekende waarde een bestaande categorie of <strong>Zonder categorie</strong>. De keuze geldt voor alle rijen met die waarde.</p>
          {unknownCategories.map((category) => {
            const replacement = overrides.get(category);
            const selected = replacement === "" ? "none" : categories.includes(replacement) ? `category:${replacement}` : "";
            return (
              <label className="certificate-import-category" key={category}>
                <span>{category}</span>
                <Select value={selected} onChange={(event) => onResolve(category, event.target.value)}>
                  <option value="">Maak een keuze</option>
                  <option value="none">Zonder categorie</option>
                  {categories.map((option) => <option value={`category:${option}`} key={option}>{option}</option>)}
                </Select>
              </label>
            );
          })}
        </section>
      )}
    </>
  );
}

function formatValue(value, field) {
  if (value === undefined) return "—";
  if (value === null || value === "") return field === "category" ? "Zonder categorie" : "Leeg";
  if (typeof value === "boolean") return value ? "Ja" : "Nee";
  return String(value);
}

function CertificateImportReport({ report, fields, completed = false }) {
  const labels = completed ? completedActions : actions;
  const { counts, rows } = report;

  return (
    <>
      <dl className="certificate-import-counts">
        {[[labels.add, counts.added], [labels.update, counts.updated], [labels.skip, counts.skipped], ["Fouten", counts.errors]].map(([label, count]) => (
          <div key={label}><dt>{label}</dt><dd>{count}</dd></div>
        ))}
      </dl>
      <div className="certificate-import-table-wrap" tabIndex={0} role="region" aria-label={completed ? "Importresultaat per rij" : "Controle per rij"}>
        <table className="certificate-import-table certificate-import-review-table">
          <thead>
            <tr>
              <th scope="col">Rij</th>
              {fields.map(({ key, label }) => <th scope="col" key={key}>{label}</th>)}
              <th scope="col">Actie</th><th scope="col">Meldingen</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ rowNumber, values, action, errors, reason }) => (
              <tr key={rowNumber}>
                <th scope="row">{rowNumber}</th>
                {fields.map(({ key }) => <td key={key}>{formatValue(values?.[key], key)}</td>)}
                <td><span className="certificate-import-action" data-action={action}>{labels[action]}</span></td>
                <td>
                  {Object.keys(errors ?? {}).length > 0 ? (
                    <ul className="certificate-import-row-errors">
                      {Object.entries(errors).map(([field, message]) => (
                        <li key={field}><strong>{fieldLabels[field] ?? "Rij"}</strong> · {message}</li>
                      ))}
                    </ul>
                  ) : reason || "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default function CertificateImportDialog({ onClose, onImported }) {
  const dialog = useRef(null);
  const heading = useRef(null);
  const saving = useRef(false);
  const titleId = useId();
  const [step, setStep] = useState(0);
  const [file, setFile] = useState(null);
  const [mapping, setMapping] = useState({});
  const [categories, setCategories] = useState(null);
  const [overrides, setOverrides] = useState(() => new Map());
  const [overwrite, setOverwrite] = useState(false);
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [refreshError, setRefreshError] = useState(false);

  const rawRows = file ? mapCertificateRows(file.rows, mapping) : [];
  const unknownCategories = categories ? getUnknownCertificateCategories(rawRows, categories) : [];
  const categoryMappings = new Map((categories ?? []).map((category) => [category, category]));
  for (const category of unknownCategories) {
    if (overrides.has(category)) categoryMappings.set(category, overrides.get(category));
  }
  const mappedRows = file && categoryMappings.size ? mapCertificateRows(file.rows, mapping, categoryMappings) : rawRows;
  const unresolvedCategories = categories && getUnknownCertificateCategories(mappedRows, categories).length > 0;
  const mappedFields = certificateImportFields.filter(({ key }) => mapping[key] !== undefined);

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal();
  }, []);

  useEffect(() => {
    heading.current.focus();
  }, [step]);

  const selectFile = async (files) => {
    if (busy || !files.length) return;
    setError("");
    setFile(null);
    setOverrides(new Map());
    if (files.length !== 1) {
      setError("Kies één CSV-bestand tegelijk.");
      return;
    }
    const [chosen] = Array.from(files);
    if (!chosen.name.toLocaleLowerCase("nl").endsWith(".csv")) {
      setError("Kies een CSV-bestand met de extensie .csv.");
      return;
    }
    if (chosen.size > maxFileSize) {
      setError("Het bestand is groter dan 2 MiB. Verdeel het bestand over meerdere imports.");
      return;
    }

    setBusy("Bestand lezen…");
    try {
      const buffer = await chosen.arrayBuffer();
      let text;
      try {
        text = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
      } catch {
        throw new Error("Het bestand is geen geldige UTF-8. Exporteer het opnieuw als CSV (UTF-8).");
      }
      const parsed = parseCertificateCsv(text);
      setFile({ name: chosen.name, ...parsed });
      setMapping(suggestCertificateMapping(parsed.headers));
    } catch (failure) {
      setError(failure.message || "Het bestand kon niet worden gelezen.");
    } finally {
      setBusy("");
    }
  };

  const showMapping = async () => {
    setStep(1);
    setPreview(null);
    setOverwrite(false);
    setError("");
    setCategories(null);
    setBusy("Categorieën ophalen…");
    try {
      setCategories(await getCertificateImportCategories());
    } catch (failure) {
      setError(failure.message || "De categorieën konden niet worden opgehaald.");
    } finally {
      setBusy("");
    }
  };

  const changeMapping = (key, column) => {
    setMapping((current) => {
      const changed = { ...current };
      if (column === "") delete changed[key];
      else changed[key] = Number(column);
      return changed;
    });
    if (key === "category") setOverrides(new Map());
  };

  const resolveCategory = (category, choice) => {
    setOverrides((current) => {
      const changed = new Map(current);
      if (choice === "") changed.delete(category);
      else changed.set(category, choice === "none" ? "" : choice.slice("category:".length));
      return changed;
    });
  };

  const checkRows = async (allowOverwrite = overwrite) => {
    setStep(2);
    setPreview(null);
    setError("");
    setBusy("Rijen controleren…");
    try {
      setPreview(await previewCertificateImport({ rows: mappedRows, overwrite: allowOverwrite }));
    } catch (failure) {
      setError(failure.message || "Het bestand kon niet worden gecontroleerd.");
    } finally {
      setBusy("");
    }
  };

  const refreshOverview = async (savedResult) => {
    setBusy("Kaartenoverzicht vernieuwen…");
    setRefreshError(false);
    try {
      await onImported(savedResult);
    } catch {
      setRefreshError(true);
    } finally {
      setBusy("");
    }
  };

  const confirmImport = async () => {
    if (saving.current || !preview || preview.counts.errors > 0) return;
    saving.current = true;
    setError("");
    setBusy("Certificaten opslaan…");
    try {
      const saved = await importCertificates({ rows: mappedRows, overwrite, previewToken: preview.previewToken });
      setResult(saved);
      setStep(3);
      await refreshOverview(saved);
    } catch (failure) {
      setPreview(null);
      setError(failure.message || "De import kon niet worden bevestigd. Controleer de rijen opnieuw.");
    } finally {
      saving.current = false;
      setBusy("");
    }
  };

  const close = () => dialog.current.close();

  return (
    <dialog
      ref={dialog}
      className="skills-dialog certificate-import-dialog"
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(event) => { if (saving.current || busy) event.preventDefault(); }}
    >
      <h2 id={titleId}>Certificaten importeren</h2>
      <ol className="certificate-import-steps" aria-label="Importstappen">
        {steps.map((label, index) => <li aria-current={index === step ? "step" : undefined} key={label}>{label}</li>)}
      </ol>
      <h3 ref={heading} tabIndex={-1}>{steps[step]}</h3>
      <div className="certificate-import-body" aria-busy={Boolean(busy)}>
        {step === 0 && <CertificateFileStep file={file} busy={Boolean(busy)} onSelect={selectFile} />}
        {step === 1 && (
          <CertificateMappingStep
            file={file}
            mapping={mapping}
            onMap={changeMapping}
            categories={categories ?? []}
            unknownCategories={unknownCategories}
            overrides={overrides}
            onResolve={resolveCategory}
          />
        )}
        {step === 2 && (
          <>
            <label className="certificate-import-overwrite">
              <input type="checkbox" checked={overwrite} disabled={Boolean(busy)} onChange={(event) => {
                setOverwrite(event.target.checked);
                checkRows(event.target.checked);
              }} />
              <span>Bestaande certificaten met dezelfde naam bijwerken. Gekoppelde lege velden wissen de inhoud, behalve bij <strong>Actief</strong>.</span>
            </label>
            {preview && <CertificateImportReport report={preview} fields={mappedFields} />}
            {preview?.counts.errors > 0 && <p>Los de fouten op in de kolomkoppeling of in het bestand voordat je de import bevestigt.</p>}
            {preview && !preview.counts.errors && (
              <p>{preview.counts.added || preview.counts.updated ? "Controleer de acties. Na bevestiging worden de wijzigingen opgeslagen." : "Alle rijen worden overgeslagen. Er worden geen wijzigingen opgeslagen."}</p>
            )}
          </>
        )}
        {step === 3 && result && <CertificateImportReport report={result} fields={mappedFields} completed />}
      </div>
      {busy && <p className="certificate-import-status" role="status"><progress aria-label={busy} />{busy}</p>}
      {error && <p className="certificate-import-error" role="alert">{error}</p>}
      {refreshError && <p className="certificate-import-error" role="alert">De import is opgeslagen. Het kaartenoverzicht kon alleen niet worden vernieuwd. Probeer het overzicht opnieuw op te halen of ververs de pagina.</p>}
      <div className="skills-dialog-actions certificate-import-footer">
        {step === 0 && (
          <>
            <Button variant="secondary" disabled={Boolean(busy)} onClick={close}>Annuleren</Button>
            <Button variant="primary" disabled={!file || Boolean(busy)} onClick={showMapping}>Kolommen koppelen</Button>
          </>
        )}
        {step === 1 && (
          <>
            <Button variant="secondary" disabled={Boolean(busy)} onClick={() => { setError(""); setStep(0); }}>Terug naar bestand</Button>
            {categories ? (
              <Button variant="primary" disabled={mapping.name === undefined || unresolvedCategories || Boolean(busy)} onClick={() => checkRows()}>Rijen controleren</Button>
            ) : (
              <Button variant="primary" disabled={Boolean(busy)} onClick={showMapping}>Categorieën ophalen</Button>
            )}
          </>
        )}
        {step === 2 && (
          <>
            <Button variant="secondary" disabled={Boolean(busy)} onClick={showMapping}>Terug naar koppelingen</Button>
            {preview ? (
              <Button variant="primary" disabled={preview.counts.errors > 0 || Boolean(busy)} onClick={confirmImport}>Import bevestigen</Button>
            ) : (
              <Button variant="primary" disabled={Boolean(busy)} onClick={() => checkRows()}>Opnieuw controleren</Button>
            )}
          </>
        )}
        {step === 3 && (
          <>
            {refreshError && <Button variant="secondary" disabled={Boolean(busy)} onClick={() => refreshOverview(result)}>Overzicht vernieuwen</Button>}
            <Button variant="primary" disabled={Boolean(busy)} onClick={close}>Sluiten</Button>
          </>
        )}
      </div>
    </dialog>
  );
}
