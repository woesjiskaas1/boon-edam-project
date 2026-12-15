// Controleren van de rijen voor de andere soorten import:
// rollen, skills, certificaten en landen/vestigingen.
// (Medewerkers staan in importMatching.js, die zijn het ingewikkeldst.)
//
// Elke functie krijgt de rijen uit het bestand en geeft terug:
// {
//   rows: [{ line, status, messages, label, data }],
//   unresolved: { soort: Map(sleutel -> { key, label, count }) }
// }
// - status:  "ok", "warning", "duplicate" of "error" (zelfde als bij medewerkers)
// - label:   korte naam van de rij, voor het resultaat en het foutrapport
// - data:    wat er straks wordt opgeslagen
//
// Net als importMatching.js: gewone functies zonder React, dus los te testen.

import {
  normalizeText,
  matchCountry,
  matchLocation,
  matchItem,
  matchCategory,
  splitList,
  fixCase,
} from "./importMatching.js";
import { findCountryCode, dutchCountryName } from "./worldCountries.js";

// ---------- Hulpfuncties die alle soorten gebruiken ----------

// Alle cellen die bij één veld horen, samen als tekst.
function cellsFor(cells, mapping) {
  return (field) =>
    mapping
      .map((column, columnIndex) => (column.field === field ? String(cells[columnIndex] ?? "").trim() : ""))
      .filter(Boolean)
      .join("; ");
}

// De status van een rij uit de fouten, waarschuwingen en of hij al bestaat.
function statusOf(errors, warnings, isDuplicate) {
  if (errors.length > 0) return "error";
  if (isDuplicate) return "duplicate";
  if (warnings.length > 0) return "warning";
  return "ok";
}

// Een lijst bijhouden van waarden die het portaal niet kent.
function createUnresolved(kinds) {
  const unresolved = Object.fromEntries(kinds.map((kind) => [kind, new Map()]));
  const note = (kind, key, label) => {
    const entry = unresolved[kind].get(key) ?? { key, label, count: 0 };
    entry.count += 1;
    unresolved[kind].set(key, entry);
  };
  return { unresolved, note };
}

// Eerdere koppelingen + keuzes van nu (keuzes van nu winnen).
function mergeLearned(learned = {}, choices = {}) {
  const kinds = new Set([...Object.keys(learned), ...Object.keys(choices)]);
  return Object.fromEntries([...kinds].map((kind) => [kind, { ...(learned[kind] ?? {}), ...(choices[kind] ?? {}) }]));
}

// Rijnummer zoals in Excel: de kopregel + 1, en Excel begint bij 1.
// Zonder kopregel is headerIndex -1, dan is de eerste rij rij 1.
function lineNumber(headerIndex, index) {
  return headerIndex + index + 2;
}

// Lege rijen overslaan (bijv. een lege regel onderaan in Excel).
function dataRows(rows, headerIndex) {
  return rows
    .slice(headerIndex + 1)
    .map((cells, index) => ({ cells, line: lineNumber(headerIndex, index) }))
    .filter(({ cells }) => cells.some((cell) => String(cell ?? "").trim() !== ""));
}

// Een naam die volledig in HOOFDLETTERS staat netjes maken, maar korte
// afkortingen ("HR", "VCA", "BHV") laten we zo.
function tidyName(name) {
  const text = String(name ?? "").trim();
  if (text.length <= 5 || text !== text.toUpperCase()) return text;
  return fixCase(text);
}

// ---------- Rollen ----------

// Velden: name (verplicht), description, skills, esco (link), escoCode.
export function buildRoleRows({ rows, headerIndex, mapping, context, choices }) {
  const { jobRoles, skills } = context;
  const learned = mergeLearned(context.learned, choices);
  const { unresolved, note } = createUnresolved(["skill"]);
  const existing = new Set(
    jobRoles.flatMap((role) => [normalizeText(role.name), normalizeText(role.escoTitle)]).filter(Boolean)
  );
  const seen = new Set();

  const result = dataRows(rows, headerIndex).map(({ cells, line }) => {
    const get = cellsFor(cells, mapping);
    const errors = [];
    const warnings = [];
    let hasUnresolvedLinks = false;
    let isDuplicate = false;

    const name = tidyName(get("name"));
    if (!name) errors.push("Geen naam");
    else if (existing.has(normalizeText(name))) {
      isDuplicate = true;
      warnings.push("Deze rol bestaat al in het portaal");
    } else if (seen.has(normalizeText(name))) {
      isDuplicate = true;
      warnings.push("Staat dubbel in dit bestand");
    }
    seen.add(normalizeText(name));

    // Skills: koppelen aan skills die al bestaan.
    const skillIds = [];
    for (const raw of splitList(get("skills"))) {
      const id = matchItem(raw, skills, "skill", learned);
      if (id === "ignore") continue;
      if (id === null) {
        hasUnresolvedLinks = true;
        warnings.push(`Skill onbekend: "${raw}"`);
        note("skill", normalizeText(raw), raw);
      } else if (!skillIds.includes(id)) {
        skillIds.push(id);
      }
    }

    // ESCO: een link (http://data.europa.eu/esco/occupation/...) en/of een code (2423.1).
    // Staat er een code in de link-kolom, dan is het toch een code.
    const esco = get("esco");
    const escoUri = esco.startsWith("http") ? esco : "";
    const escoCode = get("escoCode") || (esco && !escoUri ? esco : "");
    // Uit ESCO? Dan is de naam uit het bestand ook de officiële ESCO-naam.
    // Later kun je op de rolpagina een eigen Boon Edam-naam geven.
    const escoTitle = escoUri || escoCode ? name : "";

    return {
      line,
      label: name || `Rij ${line}`,
      status: statusOf(errors, warnings, isDuplicate),
      hasUnresolvedLinks,
      messages: [...errors, ...warnings],
      data: {
        name,
        description: get("description"),
        skills: skillIds.map((id) => ({ id })),
        escoUri,
        escoCode,
        escoTitle,
      },
    };
  });

  return { rows: result, unresolved };
}

// ---------- Skills ----------

// Velden: name (verplicht), category.
export function buildSkillRows({ rows, headerIndex, mapping, context }) {
  const { skills, categories } = context;
  const known = [...new Set([...categories, ...skills.map((skill) => skill.category).filter(Boolean)])];
  const existing = new Set(
    skills.flatMap((skill) => [normalizeText(skill.name), normalizeText(skill.escoTitle)]).filter(Boolean)
  );
  const seen = new Set();

  const result = dataRows(rows, headerIndex).map(({ cells, line }) => {
    const get = cellsFor(cells, mapping);
    const errors = [];
    const warnings = [];
    const info = [];
    let isDuplicate = false;

    const name = tidyName(get("name"));
    if (!name) errors.push("Geen naam");
    else if (existing.has(normalizeText(name))) {
      isDuplicate = true;
      warnings.push("Deze skill bestaat al in het portaal");
    } else if (seen.has(normalizeText(name))) {
      isDuplicate = true;
      warnings.push("Staat dubbel in dit bestand");
    }
    seen.add(normalizeText(name));

    const rawCategory = get("category");
    const category = matchCategory(rawCategory, known);
    if (rawCategory && normalizeText(rawCategory) !== normalizeText(category)) {
      info.push(`Categorie "${rawCategory}" wordt "${category}"`);
    }

    return {
      line,
      label: name || `Rij ${line}`,
      status: statusOf(errors, warnings, isDuplicate),
      messages: [...errors, ...warnings, ...info],
      data: { name, category },
    };
  });

  return { rows: result, unresolved: {} };
}

// ---------- Certificaten ----------

// Velden: name (verplicht), category, description.
export function buildCertificateRows({ rows, headerIndex, mapping, context }) {
  const { certificates, categories } = context;
  const known = [...new Set([...categories, ...certificates.map((certificate) => certificate.category).filter(Boolean)])];
  const existing = new Set(certificates.map((certificate) => normalizeText(certificate.name)));
  const seen = new Set();

  const result = dataRows(rows, headerIndex).map(({ cells, line }) => {
    const get = cellsFor(cells, mapping);
    const errors = [];
    const warnings = [];
    const info = [];
    let isDuplicate = false;

    const name = tidyName(get("name"));
    if (!name) errors.push("Geen naam");
    else if (existing.has(normalizeText(name))) {
      isDuplicate = true;
      warnings.push("Dit certificaat bestaat al in het portaal");
    } else if (seen.has(normalizeText(name))) {
      isDuplicate = true;
      warnings.push("Staat dubbel in dit bestand");
    }
    seen.add(normalizeText(name));

    const rawCategory = get("category");
    const category = matchCategory(rawCategory, known);
    if (rawCategory && normalizeText(rawCategory) !== normalizeText(category)) {
      info.push(`Categorie "${rawCategory}" wordt "${category}"`);
    }
    if (!category) warnings.push("Geen categorie");

    return {
      line,
      label: name || `Rij ${line}`,
      status: statusOf(errors, warnings, isDuplicate),
      messages: [...errors, ...warnings, ...info],
      data: { name, category, description: get("description") },
    };
  });

  return { rows: result, unresolved: {} };
}

// ---------- Landen en vestigingen ----------

// Een land uit het bestand opzoeken:
// 1. Staat het al in het portaal? (ook "DE", "Deutschland", "德国")
// 2. Zo niet: kent de browser het? Dan wordt het een nieuw land met de
//    Nederlandse naam ("España" -> "Spanje").
// 3. Anders: onbekend (bijv. een typfout). Dat koppel je zelf.
// "newCountry" is wat de gebruiker koppelt: een landnaam, "asis" of "ignore".
export function resolveCountry(raw, countries, learned = {}) {
  const chosen = learned.newCountry?.[normalizeText(raw)];
  if (chosen === "ignore") return { ignored: true };
  if (chosen === "asis") return { name: tidyName(raw), code: "", isNew: true };

  const text = chosen ?? raw;
  const existing = matchCountry(text, countries);
  if (existing) {
    const country = countries.find((item) => item.name === existing);
    return { name: existing, code: country?.code ?? "", isNew: false };
  }
  const code = findCountryCode(text);
  if (code) return { name: dutchCountryName(code), code: code.toLowerCase(), isNew: true };
  return null;
}

// Velden: country (verplicht), location.
// Een rij met alleen een land voegt het land toe. Met een vestiging erbij
// komt het land erbij (als het nog niet bestond) én de vestiging.
export function buildLocationRows({ rows, headerIndex, mapping, context, choices }) {
  const { countries, locations } = context;
  const learned = mergeLearned(context.learned, choices);
  const { unresolved, note } = createUnresolved(["newCountry"]);
  const seen = new Set();

  const result = dataRows(rows, headerIndex).map(({ cells, line }) => {
    const get = cellsFor(cells, mapping);
    const errors = [];
    const warnings = [];
    const info = [];
    let isDuplicate = false;

    const rawCountry = get("country");
    const rawLocation = get("location");
    const country = rawCountry ? resolveCountry(rawCountry, countries, learned) : null;

    if (!rawCountry) {
      errors.push("Geen land ingevuld");
    } else if (country?.ignored) {
      errors.push("Genegeerd");
    } else if (country === null) {
      errors.push(`Land onbekend: "${rawCountry}"`);
      note("newCountry", normalizeText(rawCountry), rawCountry);
    } else {
      if (normalizeText(country.name) !== normalizeText(rawCountry)) {
        info.push(`"${rawCountry}" herkend als ${country.name}`);
      }
      if (country.isNew) info.push(`Nieuw land: ${country.name}`);
    }

    let location = "";
    if (country && !country.ignored) {
      if (rawLocation) {
        const existing = country.isNew ? "" : matchLocation(rawLocation, country.name, locations, learned);
        location = existing || tidyName(rawLocation);
        if (existing) {
          isDuplicate = true;
          warnings.push(`Vestiging ${existing} bestaat al`);
        }
      } else if (!country.isNew) {
        isDuplicate = true;
        warnings.push("Dit land bestaat al");
      }

      // Twee keer hetzelfde in het bestand?
      const key = `${normalizeText(country.name)}|${normalizeText(location)}`;
      if (!isDuplicate && seen.has(key)) {
        isDuplicate = true;
        warnings.push("Staat dubbel in dit bestand");
      }
      seen.add(key);
    }

    const countryName = country && !country.ignored ? country.name : "";
    return {
      line,
      label: location ? `${location} (${countryName})` : countryName || rawCountry || `Rij ${line}`,
      status: statusOf(errors, warnings, isDuplicate),
      messages: [...errors, ...warnings, ...info],
      data: {
        country: countryName ? { name: country.name, code: country.code } : null,
        location,
      },
    };
  });

  return { rows: result, unresolved };
}
