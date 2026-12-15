import importTypes from "../data/importTypes.js";
import { analyseSheet } from "./importDetect.js";
import { guessNameOrder } from "./importMatching.js";

const collectionByType = {
  skills: "skills",
  certificates: "certificates",
  roles: "jobRoles",
  employees: "employees",
};

function currentLearned(learned, records) {
  const countries = new Set(records.countries.map(({ name }) => name));
  const locations = new Set(records.locations.map(({ country, name }) => `${country}|${name}`));
  const roles = new Set(records.jobRoles.map(({ id }) => id));
  const skills = new Set(records.skills.map(({ id }) => id));
  const matches = {
    country: (name) => countries.has(name),
    location: (name, key) => locations.has(`${key.split("|", 1)[0]}|${name}`),
    role: (id) => roles.has(id),
    skill: (id) => skills.has(id),
  };

  return {
    ...learned,
    ...Object.fromEntries(Object.entries(matches).map(([kind, exists]) => [
      kind,
      Object.fromEntries(Object.entries(learned[kind] ?? {}).filter(([key, target]) =>
        target === "ignore" || exists(target, key)
      )),
    ])),
  };
}

function addCountry(records, country) {
  if (!records.countries.some(({ name }) => name === country.name)) records.countries.push(country);
}

function keepSavedRecord(records, type, saved) {
  if (type !== "locations") {
    records[collectionByType[type]].push(saved);
    return;
  }

  addCountry(records, saved.country);
  const { location } = saved;
  if (location && !records.locations.some(({ name, country }) => name === location.name && country === location.country)) {
    records.locations.push(location);
  }
}

export async function runImportBatch({ queue, setups, learned = {}, onProgress }) {
  const contexts = Object.values(setups).map(({ context }) => context);
  const collections = ["countries", "locations", ...Object.values(collectionByType)];
  // Volgende tabbladen hebben de opgeslagen records nodig vóór de volgende React-render.
  const records = Object.fromEntries(collections.map((key) => [
    key,
    [...(contexts.find((context) => context[key])?.[key] ?? [])],
  ]));
  const failedEmployeeEmails = new Set();
  const summaries = [];

  for (const { type, sheet } of queue) {
    const config = importTypes[type];
    const { headerIndex, mapping, mappingProblems } = analyseSheet(sheet, type);
    const summary = { imported: 0, failed: 0, duplicate: 0, skippedRows: 0, issues: [] };

    if (mappingProblems.length > 0) {
      summary.skippedRows = sheet.rows.slice(headerIndex + 1).filter((row) =>
        row.some((cell) => String(cell ?? "").trim())
      ).length;
      summary.issues.push({ message: mappingProblems.join(" ") });
    } else {
      const { context: sourceContext, onImportRow } = setups[type];
      const context = { ...sourceContext, ...records, learned: currentLearned(learned, records) };
      const { rows } = config.build({
        rows: sheet.rows,
        headerIndex,
        mapping,
        nameOrder: config.usesNameOrder ? guessNameOrder(sheet.rows, headerIndex) : undefined,
        context,
        choices: {},
      });

      for (const row of rows) {
        const label = config.labelOf(row);
        if (type === "employees" && failedEmployeeEmails.has(row.email)) {
          summary.skippedRows += 1;
          summary.issues.push({
            line: row.line,
            label,
            message: "Een eerdere poging met dit e-mailadres is mislukt. Controleer de medewerker in het portaal.",
          });
          continue;
        }

        if (row.status === "duplicate") {
          summary.duplicate += 1;
          continue;
        }

        if (row.status === "error" || row.hasUnresolvedLinks) {
          summary.skippedRows += 1;
          summary.issues.push({ line: row.line, label, message: row.messages.join(" ") || "Controleer deze rij." });
          continue;
        }

        try {
          const saved = await onImportRow(config.toSave(row), context);
          keepSavedRecord(records, type, saved);
          summary.imported += 1;
        } catch (error) {
          if (type === "employees") {
            failedEmployeeEmails.add(row.email);
            if (error?.importedEmployee) records.employees.push(error.importedEmployee);
          }
          if (type === "locations" && error?.importedCountry) addCountry(records, error.importedCountry);
          summary.failed += 1;
          summary.issues.push({ line: row.line, label, message: error?.message || "Deze rij kon niet worden opgeslagen." });
        }
      }
    }

    summaries.push(summary);
    onProgress?.(summaries.length, summary);
  }

  return summaries;
}
