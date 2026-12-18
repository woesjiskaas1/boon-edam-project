import { useRef, useState } from "react";
import Button from "../components/atoms/Button";
import NoDatabaseBadge from "../components/atoms/NoDatabaseBadge";
import ImportUpload from "../components/organisms/ImportUpload";
import ImportPlan from "../components/organisms/ImportPlan";
import ImportData from "./ImportData";
import { downloadCsv } from "../utils/downloadCsv";
import { runImportBatch } from "../utils/importBatch";
import { readImportFile, MAX_ROWS } from "../utils/importParser";
import { buildQueue, detectSheetType, TYPE_LABELS } from "../utils/importDetect";
import { loadLearned } from "../utils/importMatching";
import "../styles/import.css";

// Algemeen importeren: één bestand met wat je maar hebt (medewerkers, rollen,
// skills, certificaten en/of landen), op één of meer tabbladen.
//
// 1. Bestand kiezen.
// 2. Overzicht: per tabblad raadt het portaal wat erin staat (detectSheetType).
//    Je kunt het aanpassen of een tabblad overslaan.
// 3. Importeer de gekozen tabbladen ineens of controleer ze één voor één.
// 4. Samenvatting.
//
// "setups" komt uit App.jsx: per soort de context en de opslagfunctie,
// precies wat de losse importpagina's ook krijgen.
function describeSummary(summary) {
  if (summary.skipped) return "Overgeslagen";
  if (summary.nothingNew) return "Niets nieuw (bestond al)";

  const counts = [`${summary.imported} geïmporteerd`];
  if (summary.duplicate) counts.push(`${summary.duplicate} bestonden al of stonden dubbel`);
  if (summary.skippedRows) counts.push(`${summary.skippedRows} overgeslagen`);
  if (summary.failed) counts.push(`${summary.failed} niet gelukt`);
  return counts.join(", ");
}

function ImportAll({ setups, onFinish }) {
  const [step, setStep] = useState("upload");
  const [isReading, setIsReading] = useState(false);
  const [readError, setReadError] = useState("");
  const [fileName, setFileName] = useState("");
  // Per tabblad: { sheet, type }. type "" = overslaan.
  const [plan, setPlan] = useState([]);
  const [createMissing, setCreateMissing] = useState(true);
  // De tabbladen in de volgorde van importeren, en waar we nu zijn.
  const [queue, setQueue] = useState([]);
  const [current, setCurrent] = useState(0);
  const [summaries, setSummaries] = useState([]);
  const [batchError, setBatchError] = useState("");
  const batchRunning = useRef(false);

  const handleFile = async (file) => {
    setIsReading(true);
    setReadError("");
    try {
      const sheets = (await readImportFile(file)).filter((sheet) => sheet.rows.length > 0);
      if (sheets.length === 0) throw new Error("Dit bestand is leeg.");
      if (sheets.some((sheet) => sheet.rows.length > MAX_ROWS)) {
        throw new Error(`Een tabblad heeft meer dan ${MAX_ROWS} rijen. Splits het op in kleinere bestanden.`);
      }
      setFileName(file.name);
      setPlan(sheets.map((sheet) => ({ sheet, type: detectSheetType(sheet) })));
      setStep("plan");
    } catch (error) {
      setReadError(error.message);
    } finally {
      setIsReading(false);
    }
  };

  const changeType = (index, type) => {
    setPlan((items) => items.map((item, itemIndex) => (itemIndex === index ? { ...item, type } : item)));
  };

  const start = () => {
    setQueue(buildQueue(plan, createMissing));
    setCurrent(0);
    setSummaries([]);
    setStep("run");
  };

  const startBatch = async () => {
    if (batchRunning.current) return;
    const batchQueue = buildQueue(plan, createMissing);
    if (batchQueue.length === 0) return;

    batchRunning.current = true;
    setQueue(batchQueue);
    setCurrent(0);
    setSummaries([]);
    setBatchError("");
    setStep("batch");
    try {
      await runImportBatch({
        queue: batchQueue,
        setups,
        learned: loadLearned(),
        onProgress: (completed, summary) => {
          setCurrent(completed);
          setSummaries((previous) => [...previous, summary]);
        },
      });
    } catch (error) {
      setBatchError(error?.message || "De import kon niet worden afgerond.");
    } finally {
      batchRunning.current = false;
      setStep("done");
    }
  };

  // Een tabblad is klaar (of overgeslagen): door naar het volgende.
  const next = (summary) => {
    setSummaries((items) => [...items, summary]);
    if (current + 1 < queue.length) {
      setCurrent(current + 1);
    } else {
      setStep("done");
    }
  };

  const startOver = () => {
    setStep("upload");
    setPlan([]);
    setQueue([]);
    setSummaries([]);
    setBatchError("");
  };

  const item = queue[current];
  const nextItem = queue[current + 1];
  const hasIssues = summaries.some((summary) => summary.issues?.length > 0);
  const locationsNotice = setups.locations?.notice;
  const showLocationsNotice = locationsNotice && step !== "upload" && step !== "run" &&
    plan.some(({ type }) => type === "locations");

  const downloadReport = () => {
    downloadCsv("importmeldingen.csv", [
      ["Tabblad", "Rij", "Naam", "Melding"],
      ...summaries.flatMap((summary, index) => (summary.issues ?? []).map(({ line, label, message }) => [
        queue[index].sheet.name, line, label, message,
      ])),
    ]);
  };

  return (
    <section className="page import-page" aria-labelledby="import-all-title">
      <div className="employees-header">
        <div>
          <h1 id="import-all-title">Importeren</h1>
          <p>Eén bestand met alles wat je hebt: medewerkers, rollen, skills, certificaten en landen. Het portaal zoekt zelf uit wat waar staat.</p>
        </div>
      </div>

      {showLocationsNotice && (
        <p className="import-notice" role="status"><NoDatabaseBadge /> {locationsNotice}</p>
      )}

      {step === "upload" && (
        <ImportUpload
          fields={Object.entries(TYPE_LABELS).map(([key, label]) => ({ key, label }))}
          examples={["Medewerkers", "Rollen", "Skills"]}
          notes={[
            "Zet elke soort op een eigen tabblad, of gebruik één tabblad met alleen medewerkers.",
            "Het portaal herkent per tabblad zelf wat erin staat, aan de kolomnamen (ook in andere talen) en aan de naam van het tabblad.",
            "Alles wordt in de goede volgorde geïmporteerd: eerst landen, skills, certificaten en rollen, daarna de medewerkers.",
            "Staan er in je medewerkerslijst rollen of skills die nog niet bestaan? Die kun je eerst laten aanmaken.",
            "Bekijk na het uploaden de herkende tabbladen. Daarna kun je alles importeren of elk tabblad apart controleren.",
          ]}
          isReading={isReading}
          error={readError}
          onFile={handleFile}
          templateHref={`${import.meta.env.BASE_URL}data/voorbeeld-algemeen-importeren.xlsx`}
        />
      )}

      {step === "plan" && (
        <ImportPlan
          fileName={fileName}
          plan={plan}
          createMissing={createMissing}
          onTypeChange={changeType}
          onCreateMissingChange={setCreateMissing}
          onBack={startOver}
          onStart={start}
          onImportAll={startBatch}
        />
      )}

      {step === "run" && item && (
        <>
          {/* Waar zijn we? Bijv. "2 van 4: Rollen uit tabblad Rollen" */}
          <ol className="import-queue" aria-label="Tabbladen">
            {queue.map((entry, index) => (
              <li
                key={`${entry.type}-${entry.sheet.name}`}
                className={index === current ? "is-current" : index < current ? "is-done" : ""}
                aria-current={index === current ? "step" : undefined}
              >
                <span>{index + 1}</span> {TYPE_LABELS[entry.type]}
                <small>{entry.sheet.name}</small>
              </li>
            ))}
          </ol>

          <ImportData
            // key: elk tabblad is een nieuwe import, met lege state.
            key={current}
            embedded
            type={item.type}
            {...setups[item.type]}
            preset={{ fileName: `${fileName} · ${item.sheet.name}`, sheet: item.sheet }}
            finishLabel={nextItem ? `Volgende: ${TYPE_LABELS[nextItem.type].toLowerCase()}` : "Afronden"}
            onFinish={(result) => next(result)}
            onSkip={() => next({ skipped: true })}
          />
        </>
      )}

      {step === "batch" && (
        <div className="content-card">
          <h2>Bezig met importeren…</h2>
          <div className="import-progress" role="progressbar" aria-label="Tabbladen verwerkt" aria-valuemin={0} aria-valuemax={queue.length} aria-valuenow={current}>
            <span style={{ width: `${(current / queue.length) * 100}%` }} />
          </div>
          <p className="roles-muted" role="status">
            {current} van {queue.length} onderdelen verwerkt. {item && `Nu bezig met ${item.sheet.name}.`}
          </p>
        </div>
      )}

      {step === "done" && (
        <div className="import-step">
          <div className="content-card">
            <h2>{batchError ? "Import afgebroken" : "Import klaar"}</h2>
            {batchError && <p className="form-error" role="alert">{batchError}</p>}
            <div className="employees-table-container">
              <table className="employees-table">
                <thead>
                  <tr>
                    <th scope="col">Soort</th>
                    <th scope="col">Tabblad</th>
                    <th scope="col">Resultaat</th>
                  </tr>
                </thead>
                <tbody>
                  {queue.map((entry, index) => {
                    const summary = summaries[index] ?? { skipped: true };
                    return (
                      <tr key={`${entry.type}-${entry.sheet.name}-${index}`}>
                        <td>{TYPE_LABELS[entry.type]}</td>
                        <td>{entry.sheet.name}</td>
                        <td>
                          {describeSummary(summary)}
                          {summary.issues?.length > 0 && (
                            <ul className="import-messages">
                              {summary.issues.slice(0, 3).map((issue, issueIndex) => (
                                <li key={issueIndex}>
                                  {issue.line && `Rij ${issue.line}. `}{issue.label && `${issue.label}. `}{issue.message}
                                </li>
                              ))}
                              {summary.issues.length > 3 && <li>Meer meldingen staan in het foutrapport.</li>}
                            </ul>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
          <div className="form-actions">
            {hasIssues && <Button variant="secondary" onClick={downloadReport}>Foutrapport downloaden</Button>}
            <Button variant="secondary" onClick={startOver}>Nog een bestand</Button>
            <Button variant="primary" onClick={onFinish}>Naar medewerkers</Button>
          </div>
        </div>
      )}
    </section>
  );
}

export default ImportAll;
