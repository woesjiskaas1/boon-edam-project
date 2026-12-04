import { useMemo, useState } from "react";
import NoDatabaseBadge from "../components/atoms/NoDatabaseBadge";
import ImportUpload from "../components/organisms/ImportUpload";
import ImportColumnMapping from "../components/organisms/ImportColumnMapping";
import ImportReview from "../components/organisms/ImportReview";
import ImportResult from "../components/organisms/ImportResult";
import importTypes from "../data/importTypes";
import { readImportFile, MAX_ROWS } from "../utils/importParser";
import { findHeaderRow, guessMapping, loadLearned, saveLearned } from "../utils/importMatching";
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

// "Method not allowed" betekent: de backend heeft deze route (nog) niet.
// Dat zeggen we in gewone taal, zodat je weet dat het niet aan je bestand ligt.
function explainError(message) {
  if (/method not allowed/i.test(message)) {
    return "De backend kan dit nog niet opslaan (de route ontbreekt nog). Je bestand is in orde.";
  }
  return message;
}

// Lege keuzes: per soort onbekende waarde een leeg object.
function emptyChoices(config) {
  return Object.fromEntries(Object.keys(config.unresolvedTitles).map((kind) => [kind, {}]));
}

// Importeren uit een CSV- of Excel-bestand, in 4 stappen. Eén pagina voor
// alle soorten (medewerkers, rollen, skills, certificaten, landen).
//
// Props:
// - type:        welke soort, bijv. "roles" (zie data/importTypes.js)
// - context:     wat het portaal al kent (medewerkers, rollen, landen...),
//                nodig om te controleren en om dubbelen te vinden
// - onImportRow: slaat één rij op (functie uit App.jsx); gooit een fout als het misgaat
// - notice:      optioneel, bijv. "nog geen database" bij landen en certificaten
// - onCancel:    terug naar de pagina waar je vandaan kwam
//
// Gebruikt door Algemeen importeren (pages/ImportAll.jsx):
// - preset:      { fileName, sheet } = het tabblad is al gekozen, we beginnen bij stap 2
// - embedded:    geen eigen titel (de algemene pagina heeft er al een)
// - finishLabel: tekst van de laatste knop, bijv. "Volgende: Rollen"
// - onFinish:    aan het eind; krijgt { imported, failed } mee
// - onSkip:      dit tabblad overslaan
//
// De pagina bewaart alle state; de stappen zelf zijn organisms.
// Er wordt pas iets opgeslagen in stap 4, na het controleren.
function ImportData({ type, context, onImportRow, notice, onCancel, preset, embedded = false, finishLabel, onFinish, onSkip }) {
  const config = importTypes[type];
  // De woordenlijst voor kolomkoppen van deze soort: { veld: [woorden] }.
  const aliases = Object.fromEntries(config.fields.map((field) => [field.key, field.aliases]));

  // Kopregel, kolommen en naamvolgorde raden voor de rijen van één tabblad.
  const computeStart = (sheetRows) => {
    const header = findHeaderRow(sheetRows, aliases);
    // Is het grootste deel van de rijen Chinees? Dan staan namen in Latijnse
    // letters ("Wang Fang") waarschijnlijk ook met de achternaam eerst.
    // Eén Chinese naam tussen Europese namen verandert niets: Chinese tekens
    // zonder spatie ("张伟") splitst splitFullName altijd goed.
    const sample = sheetRows.slice(header + 1, header + 51);
    const chineseRows = sample.filter((row) => row.some((cell) => /[\u3400-\u9fff]/.test(cell))).length;
    return {
      header,
      mapping: guessMapping(sheetRows[header] ?? [], aliases, config.multiFields),
      nameOrder: sample.length > 0 && chineseRows / sample.length > 0.5 ? "last-first" : "first-last",
    };
  };
  // Met een preset weten we het tabblad al: meteen beginnen bij stap 2.
  const [initial] = useState(() => (preset ? computeStart(preset.sheet.rows) : null));

  const [step, setStep] = useState(preset ? "map" : "upload");
  // Stap 1
  const [isReading, setIsReading] = useState(false);
  const [readError, setReadError] = useState("");
  const [fileName, setFileName] = useState(preset?.fileName ?? "");
  const [sheets, setSheets] = useState(preset ? [preset.sheet] : []);
  // Stap 2
  const [sheetIndex, setSheetIndex] = useState(0);
  const [headerIndex, setHeaderIndex] = useState(initial?.header ?? 0);
  const [mapping, setMapping] = useState(initial?.mapping ?? []);
  const [nameOrder, setNameOrder] = useState(initial?.nameOrder ?? "first-last");
  // Stap 3
  const [learned] = useState(() => loadLearned());
  const [choices, setChoices] = useState(() => emptyChoices(config));
  const [remember, setRemember] = useState(true);
  // Waarden die je al gekoppeld hebt. Die zijn daarna niet meer "onbekend",
  // maar we laten ze wel staan, zodat je je keuze nog kunt veranderen.
  const [pinned, setPinned] = useState({});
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
    const result = computeStart(allSheets[index]?.rows ?? []);
    setSheetIndex(index);
    setHeaderIndex(result.header);
    setMapping(result.mapping);
    setNameOrder(result.nameOrder);
  };

  // Welk tabblad past het best bij deze soort import? Het tabblad waarvan de
  // kolomnamen de meeste velden herkennen, en een tabblad met de naam van de
  // soort (bijv. "Rollen") krijgt voorrang. Gelijk? Dan het eerste tabblad.
  const bestSheet = (allSheets) => {
    const scores = allSheets.map((sheet) => {
      const header = sheet.rows[findHeaderRow(sheet.rows, aliases)] ?? [];
      const recognized = guessMapping(header, aliases, config.multiFields).filter((column) => column.field).length;
      const namedLikeType = sheet.name.toLowerCase().includes(config.noun.many) ? 3 : 0;
      return recognized + namedLikeType;
    });
    return scores.indexOf(Math.max(...scores));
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
      startMapping(allSheets, bestSheet(allSheets));
      setStep("map");
    } catch (error) {
      setReadError(error.message);
    } finally {
      setIsReading(false);
    }
  };

  const downloadTemplate = () => {
    downloadCsv(`voorbeeld-${config.noun.many}-importeren.csv`, config.template);
  };

  // ---------- Stap 2: kolommen ----------
  const changeField = (columnIndex, field) => {
    setMapping((current) => current.map((column, index) => (index === columnIndex ? { ...column, field } : column)));
  };

  // Een andere rij als kolomnamen kiezen, of -1: het bestand heeft geen kolomnamen.
  const changeHeader = (index) => {
    setHeaderIndex(index);
    if (index >= 0) {
      setMapping(guessMapping(rows[index] ?? [], aliases, config.multiFields));
      return;
    }
    // Zonder kolomnamen kunnen we niets raden. De eerste kolom wordt het
    // belangrijkste veld (bijv. de naam van de skill); de rest kies je zelf.
    setMapping((rows[0] ?? []).map((cell, columnIndex) => ({
      field: columnIndex === 0 ? config.fields[0].key : "",
      sensitive: false,
    })));
  };

  const mapped = (field) => mapping.some((column) => column.field === field);
  const mappingProblems = config.checkMapping(mapped);
  if (mappingProblems.length > 0 && sheets.length > 1) {
    mappingProblems.push(`Dit bestand heeft ${sheets.length} tabbladen. Staat het op een ander tabblad? Kies het hierboven.`);
  }

  // ---------- Stap 3: controleren ----------
  // useMemo: alles opnieuw controleren kost tijd bij grote bestanden, dus
  // alleen als er echt iets verandert (een keuze, de kolommen...).
  const review = useMemo(
    () => (step === "review" || step === "import"
      ? config.build({ rows, headerIndex, mapping, nameOrder, context: { ...context, learned }, choices })
      : { rows: [], unresolved: {} }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [step, rows, headerIndex, mapping, nameOrder, choices, context]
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

  // Een keuze bij "Koppel onbekende waarden". Rollen en skills zijn id's
  // (getallen); landen en vestigingen zijn namen (tekst).
  const setChoice = (kind, key, value) => {
    const entry = review.unresolved[kind]?.get(key);
    if (entry) {
      setPinned((current) => ({ ...current, [kind]: new Map(current[kind]).set(key, entry) }));
    }
    setChoices((current) => {
      const next = { ...current[kind] };
      if (value === "") delete next[key];
      else next[key] = value !== "ignore" && config.numericKinds.includes(kind) ? Number(value) : value;
      return { ...current, [kind]: next };
    });
  };

  const options = config.options(context);

  // Wat er bij "Koppel onbekende waarden" staat: wat nu onbekend is, plus wat
  // je in dit scherm al gekoppeld hebt.
  const shownUnresolved = Object.fromEntries(
    Object.keys(config.unresolvedTitles).map((kind) => [
      kind,
      new Map([...(pinned[kind] ?? []), ...(review.unresolved[kind] ?? [])]),
    ])
  );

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
      const label = config.labelOf(row);
      try {
        await onImportRow(config.toSave(row));
        done.push({ line: row.line, label, ok: true });
      } catch (error) {
        done.push({ line: row.line, label, ok: false, error: explainError(error.message) });
      }
      setProgress(done.length);
      setResults([...done]);
    }
    setIsDone(true);
  };

  const downloadReport = () => {
    downloadCsv("importfouten.csv", [
      ["Rij", "Naam", "Fout"],
      ...results.filter((result) => !result.ok).map((result) => [result.line, result.label, result.error]),
    ]);
  };

  const startOver = () => {
    setStep("upload");
    setSheets([]);
    setFileName("");
    setChoices(emptyChoices(config));
    setPinned({});
    setOverrides(new Map());
    setResults([]);
    setIsDone(false);
  };

  const stepIndex = STEPS.findIndex((item) => item.key === step);

  return (
    <section className={embedded ? "import-page" : "page import-page"} aria-labelledby={embedded ? undefined : "import-title"}>
      {!embedded && (
        <div className="employees-header">
          <div>
            <h1 id="import-title">{config.title}</h1>
            <p>{config.intro}</p>
          </div>
        </div>
      )}

      {notice && (
        <p className="import-notice">
          <NoDatabaseBadge /> {notice}
        </p>
      )}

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
          fields={config.fields}
          examples={config.examples}
          notes={config.notes}
          isReading={isReading}
          error={readError}
          onFile={handleFile}
          onDownloadTemplate={downloadTemplate}
        />
      )}

      {step === "map" && (
        <ImportColumnMapping
          fields={config.fields}
          usesNameOrder={config.usesNameOrder}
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
          backLabel={preset ? "Dit tabblad overslaan" : "Ander bestand"}
          onBack={preset ? onSkip : startOver}
          onNext={() => setStep("review")}
        />
      )}

      {step === "review" && (
        <ImportReview
          noun={config.noun}
          columns={config.columns}
          unresolvedTitles={config.unresolvedTitles}
          requiredKinds={config.requiredKinds}
          rows={review.rows}
          unresolved={shownUnresolved}
          options={options}
          choices={choices}
          remember={remember}
          selected={selected}
          onChoice={setChoice}
          onRememberChange={setRemember}
          onToggleRow={toggleRow}
          onBack={() => setStep("map")}
          onImport={runImport}
          onNothingNew={onFinish ? () => onFinish({ imported: 0, failed: 0, nothingNew: true }) : undefined}
        />
      )}

      {step === "import" && (
        <ImportResult
          noun={config.noun}
          finishLabel={finishLabel ?? config.finishLabel}
          progress={progress}
          total={importTotal}
          results={results}
          isDone={isDone}
          onDownloadReport={downloadReport}
          onAgain={preset ? undefined : startOver}
          onFinish={onFinish
            ? () => onFinish({
              imported: results.filter((result) => result.ok).length,
              failed: results.filter((result) => !result.ok).length,
            })
            : onCancel}
        />
      )}

      {step === "upload" && (
        <div className="form-actions">
          <button type="button" className="secondary-button" onClick={onCancel}>
            Terug
          </button>
        </div>
      )}
    </section>
  );
}

export default ImportData;
