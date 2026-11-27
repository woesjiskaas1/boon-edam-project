import { useState } from "react";
import Button from "../components/atoms/Button";
import ImportUpload from "../components/organisms/ImportUpload";
import ImportPlan from "../components/organisms/ImportPlan";
import ImportData from "./ImportData";
import { readImportFile, MAX_ROWS } from "../utils/importParser";
import { buildQueue, detectSheetType, TYPE_LABELS } from "../utils/importDetect";
import "../styles/import.css";

// Algemeen importeren: één bestand met wat je maar hebt (medewerkers, rollen,
// skills, certificaten en/of landen), op één of meer tabbladen.
//
// 1. Bestand kiezen.
// 2. Overzicht: per tabblad raadt het portaal wat erin staat (detectSheetType).
//    Je kunt het aanpassen of een tabblad overslaan.
// 3. Elk tabblad gaat, in de goede volgorde, door de gewone import
//    (ImportData: kolommen koppelen, controleren, importeren).
// 4. Samenvatting.
//
// "setups" komt uit App.jsx: per soort de context en de opslagfunctie,
// precies wat de losse importpagina's ook krijgen.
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
  // Per tabblad wat er gebeurd is: { imported, failed } of { skipped: true }.
  const [summaries, setSummaries] = useState([]);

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
  };

  const item = queue[current];
  const nextItem = queue[current + 1];

  return (
    <section className="page import-page" aria-labelledby="import-all-title">
      <div className="employees-header">
        <div>
          <h1 id="import-all-title">Importeren</h1>
          <p>Eén bestand met alles wat je hebt: medewerkers, rollen, skills, certificaten en landen. Het portaal zoekt zelf uit wat waar staat.</p>
        </div>
      </div>

      {step === "upload" && (
        <ImportUpload
          fields={Object.entries(TYPE_LABELS).map(([key, label]) => ({ key, label }))}
          examples={["Medewerkers", "Rollen", "Skills"]}
          notes={[
            "Zet elke soort op een eigen tabblad, of gebruik één tabblad met alleen medewerkers.",
            "Het portaal herkent per tabblad zelf wat erin staat, aan de kolomnamen (ook in andere talen) en aan de naam van het tabblad.",
            "Alles wordt in de goede volgorde geïmporteerd: eerst landen, skills, certificaten en rollen, daarna de medewerkers.",
            "Staan er in je medewerkerslijst rollen of skills die nog niet bestaan? Die kun je eerst laten aanmaken.",
            "Elk tabblad controleer je apart. Er wordt niets opgeslagen voordat je dat hebt gedaan.",
          ]}
          isReading={isReading}
          error={readError}
          onFile={handleFile}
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

      {step === "done" && (
        <div className="import-step">
          <div className="content-card">
            <h2>Import klaar</h2>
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
                      <tr key={`${entry.type}-${entry.sheet.name}`}>
                        <td>{TYPE_LABELS[entry.type]}</td>
                        <td>{entry.sheet.name}</td>
                        <td>
                          {summary.skipped && <span className="roles-muted">Overgeslagen</span>}
                          {summary.nothingNew && <span className="roles-muted">Niets nieuw (bestond al)</span>}
                          {!summary.skipped && !summary.nothingNew &&
                            `${summary.imported} geïmporteerd${summary.failed ? `, ${summary.failed} niet gelukt` : ""}`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
          <div className="form-actions">
            <Button variant="secondary" onClick={startOver}>Nog een bestand</Button>
            <Button variant="primary" onClick={onFinish}>Naar medewerkers</Button>
          </div>
        </div>
      )}
    </section>
  );
}

export default ImportAll;
