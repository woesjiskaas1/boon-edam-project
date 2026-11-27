import { useMemo, useState } from "react";
import ImportUpload from "../components/organisms/ImportUpload";
import ImportColumnMapping from "../components/organisms/ImportColumnMapping";
import ImportReview from "../components/organisms/ImportReview";
import ImportResult from "../components/organisms/ImportResult";
import { readImportFile, MAX_ROWS } from "../utils/importParser";
import {
  buildImportRows,
  findHeaderRow,
  guessMapping,
  loadLearned,
  saveLearned,
} from "../utils/importMatching";
import "../styles/import.css";

const STEPS = [
  { key: "upload", label: "Bestand kiezen" },
  { key: "map", label: "Kolommen koppelen" },
  { key: "review", label: "Controleren" },
  { key: "import", label: "Importeren" },
];

// Een bestand downloaden dat in de browser is gemaakt (voorbeeld of foutrapport).
// De "﻿" aan het begin zorgt dat Excel de é, ü enz. goed toont.
function downloadCsv(fileName, rows) {
  const text = rows
    .map((row) => row.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(";"))
    .join("\r\n");
  const url = URL.createObjectURL(new Blob(["﻿" + text], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

// Medewerkers importeren uit een CSV- of Excel-bestand, in 4 stappen.
// De pagina bewaart alle state; de stappen zelf zijn organisms.
// Er wordt pas iets opgeslagen in stap 4, na het controleren.
function ImportEmployees({ employees, jobRoles, skills, countries, locations, onImportEmployee, onCancel }) {
  const [step, setStep] = useState("upload");
  // Stap 1
  const [isReading, setIsReading] = useState(false);
  const [readError, setReadError] = useState("");
  const [fileName, setFileName] = useState("");
  const [sheets, setSheets] = useState([]);
  // Stap 2
  const [sheetIndex, setSheetIndex] = useState(0);
  const [headerIndex, setHeaderIndex] = useState(0);
  const [mapping, setMapping] = useState([]);
  const [nameOrder, setNameOrder] = useState("first-last");
  // Stap 3
  const [learned] = useState(() => loadLearned());
  const [choices, setChoices] = useState({ country: {}, location: {}, role: {}, skill: {} });
  const [remember, setRemember] = useState(true);
  // Rijen die de gebruiker zelf aan- of uitvinkt: Map(rijnummer -> true/false).
  const [overrides, setOverrides] = useState(new Map());
  // Stap 4
  const [progress, setProgress] = useState(0);
  // Hoeveel we gaan importeren (vast bij de start; de lijst verandert tijdens het importeren).
  const [importTotal, setImportTotal] = useState(0);
  const [results, setResults] = useState([]);
  const [isDone, setIsDone] = useState(false);

  const rows = sheets[sheetIndex]?.rows ?? [];

  // ---------- Stap 1: bestand lezen ----------
  const startMapping = (allSheets, index) => {
    const sheetRows = allSheets[index]?.rows ?? [];
    const header = findHeaderRow(sheetRows);
    setSheetIndex(index);
    setHeaderIndex(header);
    setMapping(guessMapping(sheetRows[header] ?? []));
    // Veel Chinese tekens in het bestand? Dan staat de achternaam waarschijnlijk eerst.
    const hasChinese = sheetRows.slice(header + 1, header + 20).some((row) => row.some((cell) => /[㐀-鿿]/.test(cell)));
    setNameOrder(hasChinese ? "last-first" : "first-last");
  };

  const handleFile = async (file) => {
    setIsReading(true);
    setReadError("");
    try {
      const allSheets = (await readImportFile(file)).filter((sheet) => sheet.rows.length > 0);
      if (allSheets.length === 0) {
        throw new Error("Dit bestand is leeg.");
      }
      if (allSheets[0].rows.length > MAX_ROWS) {
        throw new Error(`Dit bestand heeft meer dan ${MAX_ROWS} rijen. Splits het op in kleinere bestanden.`);
      }
      setFileName(file.name);
      setSheets(allSheets);
      startMapping(allSheets, 0);
      setStep("map");
    } catch (error) {
      setReadError(error.message);
    } finally {
      setIsReading(false);
    }
  };

  const downloadTemplate = () => {
    downloadCsv("voorbeeld-medewerkers-importeren.csv", [
      ["Voornaam", "Tussenvoegsel", "Achternaam", "E-mailadres", "Land", "Vestiging", "Rollen", "Skills"],
      ["Piet", "van der", "Berg", "piet.vanderberg@boonedam.com", "Nederland", "Edam (hoofdkantoor)", "HR Manager", "Communicatie"],
      ["Anna", "", "Müller", "anna.mueller@boonedam.com", "DE", "Kaarst", "IT Support; Project Manager", ""],
    ]);
  };

  // ---------- Stap 2: kolommen ----------
  const changeField = (columnIndex, field) => {
    setMapping((current) => current.map((column, index) => (index === columnIndex ? { ...column, field } : column)));
  };

  const changeHeader = (index) => {
    setHeaderIndex(index);
    setMapping(guessMapping(rows[index] ?? []));
  };

  const mapped = (field) => mapping.some((column) => column.field === field);
  const mappingProblems = [];
  if (!(mapped("firstName") && mapped("lastName")) && !mapped("fullName")) {
    mappingProblems.push("Koppel een kolom voor de naam: Voornaam én Achternaam, of Volledige naam.");
  }
  if (!mapped("email")) mappingProblems.push("Koppel een kolom voor het e-mailadres.");
  if (!mapped("country")) mappingProblems.push("Koppel een kolom voor het land.");

  // ---------- Stap 3: controleren ----------
  const context = { countries, locations, jobRoles, skills, employees, learned };
  const review = useMemo(
    () => (step === "review" || step === "import"
      ? buildImportRows({ rows, headerIndex, mapping, nameOrder, context, choices })
      : { rows: [], unresolved: { country: new Map(), location: new Map(), role: new Map(), skill: new Map() } }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [step, rows, headerIndex, mapping, nameOrder, choices, employees, jobRoles, skills, countries, locations]
  );

  // Standaard aangevinkt: "Klaar" en "Let op". Fouten kunnen nooit.
  const isSelected = (row) => {
    if (row.status === "error") return false;
    if (overrides.has(row.line)) return overrides.get(row.line);
    return row.status === "ok" || row.status === "warning";
  };
  const selected = new Set(review.rows.filter(isSelected).map((row) => row.line));

  const toggleRow = (line) => {
    setOverrides((current) => new Map(current).set(line, !selected.has(line)));
  };

  const setChoice = (kind, key, value) => {
    setChoices((current) => {
      const next = { ...current[kind] };
      if (value === "") delete next[key];
      else next[key] = value === "ignore" || kind === "country" || kind === "location" ? value : Number(value);
      return { ...current, [kind]: next };
    });
  };

  // De keuzes per soort onbekende waarde.
  const options = {
    country: () => countries.map((country) => ({ value: country.name, label: country.name })),
    location: (key) => {
      const country = key.split("|")[0];
      return locations
        .filter((location) => location.country === country)
        .map((location) => ({ value: location.name, label: location.name }));
    },
    role: () => jobRoles.map((role) => ({ value: role.id, label: role.name })),
    skill: () => skills.map((skill) => ({ value: skill.id, label: skill.name })),
  };

  // ---------- Stap 4: importeren ----------
  const runImport = async () => {
    const toImport = review.rows.filter(isSelected);
    setStep("import");
    setImportTotal(toImport.length);
    setProgress(0);
    setResults([]);
    setIsDone(false);

    // Koppelingen onthouden voor de volgende keer.
    if (remember) {
      const next = { ...learned };
      for (const kind of Object.keys(choices)) next[kind] = { ...(learned[kind] ?? {}), ...choices[kind] };
      saveLearned(next);
    }

    // Eén voor één: zo zie je de voortgang en stopt een fout niet de rest.
    const done = [];
    for (const row of toImport) {
      try {
        await onImportEmployee({
          firstName: row.firstName,
          middleName: row.middleName,
          lastName: row.lastName,
          email: row.email,
          country: row.country,
          location: row.location,
          roleIds: row.roleIds,
          skillIds: row.skillIds,
        });
        done.push({ line: row.line, email: row.email, ok: true });
      } catch (error) {
        done.push({ line: row.line, email: row.email, ok: false, error: error.message });
      }
      setProgress(done.length);
      setResults([...done]);
    }
    setIsDone(true);
  };

  const downloadReport = () => {
    downloadCsv("importfouten.csv", [
      ["Rij", "E-mailadres", "Fout"],
      ...results.filter((result) => !result.ok).map((result) => [result.line, result.email, result.error]),
    ]);
  };

  const startOver = () => {
    setStep("upload");
    setSheets([]);
    setFileName("");
    setChoices({ country: {}, location: {}, role: {}, skill: {} });
    setOverrides(new Map());
    setResults([]);
    setIsDone(false);
  };

  const stepIndex = STEPS.findIndex((item) => item.key === step);

  return (
    <section className="page import-page" aria-labelledby="import-title">
      <div className="employees-header">
        <div>
          <h1 id="import-title">Medewerkers importeren</h1>
          <p>Voeg veel medewerkers tegelijk toe met een Excel- of CSV-bestand, uit elk land.</p>
        </div>
      </div>

      <ol className="import-steps">
        {STEPS.map((item, index) => (
          <li
            key={item.key}
            className={index === stepIndex ? "is-current" : index < stepIndex ? "is-done" : ""}
            aria-current={index === stepIndex ? "step" : undefined}
          >
            <span>{index + 1}</span> {item.label}
          </li>
        ))}
      </ol>

      {step === "upload" && (
        <ImportUpload
          isReading={isReading}
          error={readError}
          onFile={handleFile}
          onDownloadTemplate={downloadTemplate}
        />
      )}

      {step === "map" && (
        <ImportColumnMapping
          fileName={fileName}
          sheets={sheets}
          sheetIndex={sheetIndex}
          headerIndex={headerIndex}
          rows={rows}
          mapping={mapping}
          nameOrder={nameOrder}
          problems={mappingProblems}
          onSheetChange={(index) => startMapping(sheets, index)}
          onHeaderChange={changeHeader}
          onFieldChange={changeField}
          onNameOrderChange={setNameOrder}
          onBack={startOver}
          onNext={() => setStep("review")}
        />
      )}

      {step === "review" && (
        <ImportReview
          rows={review.rows}
          unresolved={review.unresolved}
          options={options}
          choices={choices}
          remember={remember}
          selected={selected}
          onChoice={setChoice}
          onRememberChange={setRemember}
          onToggleRow={toggleRow}
          onBack={() => setStep("map")}
          onImport={runImport}
        />
      )}

      {step === "import" && (
        <ImportResult
          progress={progress}
          total={importTotal}
          results={results}
          isDone={isDone}
          onDownloadReport={downloadReport}
          onAgain={startOver}
          onFinish={onCancel}
        />
      )}

      {step === "upload" && (
        <div className="form-actions">
          <button type="button" className="secondary-button" onClick={onCancel}>
            Terug naar medewerkers
          </button>
        </div>
      )}
    </section>
  );
}

export default ImportEmployees;
