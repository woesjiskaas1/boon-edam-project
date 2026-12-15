// De "slimme" kant van importeren: kolommen herkennen, namen splitsen en
// landen, vestigingen, rollen en skills koppelen aan wat het portaal kent.
// Alles hier zijn gewone functies zonder React, zodat je ze los kunt testen
// (zie tests/importMatching.test.js).

import {
  FIELD_ALIASES,
  SENSITIVE_WORDS,
  COUNTRY_ALIASES,
  LOCATION_ALIASES,
  DUTCH_PREFIXES,
  CATEGORY_ALIASES,
} from "../data/importAliases.js";
import { findCountryCode, dutchCountryName } from "./worldCountries.js";

// ---------- Tekst vergelijkbaar maken ----------

// "  Österreich  " -> "osterreich". Kleine letters, geen accenten, geen
// dubbele spaties. Chinese tekens blijven gewoon staan.
export function normalizeText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // accenten weg (é -> e)
    .toLowerCase()
    .replace(/[_.]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// ---------- Kolommen herkennen ----------

// Welk veld hoort bij deze kolomkop? Geeft bijv. "firstName" of "" terug.
// "aliases" is de woordenlijst van het soort import (standaard: medewerkers).
export function guessFieldForHeader(header, aliases = FIELD_ALIASES) {
  const text = normalizeText(header).replace(/[*:()]/g, "").trim();
  // Een kolomnaam is kort. Een lange tekst (een titel of een zin met
  // toevallig het woord "skills" erin) is geen kolomnaam.
  if (text === "" || text.length > 40) return "";

  // 1. Precies gelijk aan een bekende naam.
  for (const [field, words] of Object.entries(aliases)) {
    if (words.some((alias) => normalizeText(alias) === text)) return field;
  }
  // 2. Een bekende naam als los woord in de kop, bijv. "E-mail werk" of "Land (ISO)".
  for (const [field, words] of Object.entries(aliases)) {
    if (words.some((alias) => alias.length > 3 && containsWord(text, normalizeText(alias)))) {
      return field;
    }
  }
  return "";
}

function containsWord(text, word) {
  return ` ${text} `.includes(` ${word} `);
}

// Staat er gevoelige informatie in deze kolom (geboortedatum, BSN, salaris...)?
export function isSensitiveHeader(header) {
  const text = normalizeText(header);
  return SENSITIVE_WORDS.some((word) => {
    const normalized = normalizeText(word);
    // Korte woorden alleen als los woord ("tel" niet in "hotel").
    return normalized.length <= 4 ? containsWord(text.replace(/[^a-z0-9一-鿿 ]/g, " "), normalized) : text.includes(normalized);
  });
}

// In welke rij staan de kolomkoppen? Soms staan er eerst een titel of lege
// regels boven. We nemen de eerste rij (van de eerste 10) met minstens 2
// herkende kolomnamen. Geen? Dan de eerste rij met 1 herkende kolom (bijv.
// een lijst met alleen "Skill"). Anders gewoon de eerste rij.
export function findHeaderRow(rows, aliases = FIELD_ALIASES) {
  const firstRows = rows.slice(0, 10);
  const counts = firstRows.map((row) => row.filter((cell) => guessFieldForHeader(cell, aliases) !== "").length);
  const withTwo = counts.findIndex((count) => count >= 2);
  if (withTwo !== -1) return withTwo;
  const withOne = counts.findIndex((count) => count >= 1);
  return withOne !== -1 ? withOne : 0;
}

// Voor elke kolom een voorstel: { field, sensitive }.
// Elk veld maar één keer, behalve de velden in "multiFields" (bijv. rollen en
// skills mogen uit meerdere kolommen komen).
export function guessMapping(headers, aliases = FIELD_ALIASES, multiFields = ["roles", "skills"]) {
  const used = new Set();
  return headers.map((header) => {
    const field = guessFieldForHeader(header, aliases);
    if (field && (!used.has(field) || multiFields.includes(field))) {
      used.add(field);
      return { field, sensitive: false };
    }
    return { field: "", sensitive: isSensitiveHeader(header) };
  });
}

export function guessNameOrder(rows, headerIndex) {
  const sample = rows.slice(headerIndex + 1, headerIndex + 51);
  const chineseRows = sample.filter((row) => row.some((cell) => /[\u3400-\u9fff]/.test(cell))).length;
  return chineseRows > sample.length / 2 ? "last-first" : "first-last";
}

// ---------- Namen ----------

// "JAN JANSEN" -> "Jan Jansen". Alleen als alles hoofdletters of alles
// kleine letters is; "McDonald" laten we zo.
export function fixCase(name) {
  const text = String(name ?? "").trim();
  if (text === "" || (text !== text.toUpperCase() && text !== text.toLowerCase())) return text;
  return text
    .toLowerCase()
    .replace(/(^|[\s'-])(\p{L})/gu, (match, before, letter) => before + letter.toUpperCase());
}

// Haalt een Nederlands tussenvoegsel van de achternaam af:
// "van der Berg" -> { middleName: "van der", lastName: "Berg" }.
export function splitDutchPrefix(lastName) {
  const text = String(lastName ?? "").trim();
  const lower = text.toLowerCase();
  for (const prefix of DUTCH_PREFIXES) {
    if (lower.startsWith(`${prefix} `) && text.length > prefix.length + 1) {
      return { middleName: prefix, lastName: text.slice(prefix.length + 1).trim() };
    }
  }
  return { middleName: "", lastName: text };
}

// Een volledige naam splitsen. Werkt voor:
// - "Jansen, Piet"           (achternaam, komma, voornaam)
// - "Piet van der Berg"      (Nederlands tussenvoegsel)
// - "张伟"                    (Chinees: achternaam eerst, zonder spatie)
// - familyNameFirst = true   (bijv. "Wang Wei" uit China of "Nagy Anna" uit Hongarije)
export function splitFullName(fullName, { familyNameFirst = false, dutch = false } = {}) {
  const text = String(fullName ?? "").replace(/\s+/g, " ").trim();
  if (text === "") return { firstName: "", middleName: "", lastName: "" };

  // "Achternaam, Voornaam"
  if (text.includes(",")) {
    const [last, ...rest] = text.split(",");
    const prefix = dutch ? splitDutchPrefix(last) : { middleName: "", lastName: last.trim() };
    return { firstName: rest.join(",").trim(), ...prefix };
  }

  // Chinese/Japanse/Koreaanse tekens zonder spatie: eerste teken = achternaam.
  if (/^[㐀-鿿가-힯]+$/.test(text)) {
    return { firstName: text.slice(1), middleName: "", lastName: text.slice(0, 1) };
  }

  const words = text.split(" ");
  if (words.length === 1) return { firstName: words[0], middleName: "", lastName: "" };

  if (familyNameFirst) {
    return { firstName: words.slice(1).join(" "), middleName: "", lastName: words[0] };
  }

  const firstName = words[0];
  const rest = words.slice(1).join(" ");
  if (dutch) return { firstName, ...splitDutchPrefix(rest) };
  return { firstName, middleName: "", lastName: rest };
}

// ---------- E-mail ----------

export function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

// ---------- Lijsten in één cel ----------

// "HR Manager; Planner" -> ["HR Manager", "Planner"]
export function splitList(value) {
  return String(value ?? "")
    .split(/[;,|/\n]+/)
    .map((part) => part.trim())
    .filter(Boolean);
}

// ---------- Koppelen ----------

// Wat de gebruiker eerder zelf heeft gekoppeld, onthoudt de browser.
// { country: { "allemagne": "Frankrijk" }, role: { "techniker": 5 }, ... }
const LEARNED_KEY = "boonedam.import.koppelingen";

export function loadLearned() {
  try {
    return JSON.parse(localStorage.getItem(LEARNED_KEY)) ?? {};
  } catch {
    return {};
  }
}

export function saveLearned(learned) {
  try {
    localStorage.setItem(LEARNED_KEY, JSON.stringify(learned));
  } catch {
    // Opslaan lukt niet (bijv. privévenster): dan onthouden we het niet.
  }
}

// Land koppelen. Geeft de landnaam uit de lijst terug, of "" als onbekend.
export function matchCountry(raw, countries, learned = {}) {
  const text = normalizeText(raw);
  if (text === "") return "";
  if (learned.country?.[text]) return learned.country[text];

  for (const country of countries) {
    if (normalizeText(country.name) === text || normalizeText(country.code) === text) return country.name;
    const aliases = COUNTRY_ALIASES[country.name] ?? [];
    if (aliases.some((alias) => normalizeText(alias) === text)) return country.name;
  }

  // Alle andere landen van de wereld, in veel talen (zie worldCountries.js).
  // Bijv. "España" -> ES -> "Spanje", als je Spanje zelf hebt toegevoegd.
  const code = findCountryCode(raw);
  if (code) {
    const dutchName = normalizeText(dutchCountryName(code));
    const found = countries.find(
      (country) => normalizeText(country.code) === code.toLowerCase() || normalizeText(country.name) === dutchName
    );
    if (found) return found.name;
  }
  return "";
}

// Een categorie koppelen: eerst aan een categorie die al bestaat, daarna via
// vertalingen ("Safety" -> "Veiligheid"). Onbekend? Dan de tekst zelf, netjes.
export function matchCategory(raw, knownCategories = []) {
  const text = normalizeText(raw);
  if (text === "") return "";
  const existing = knownCategories.find((category) => normalizeText(category) === text);
  if (existing) return existing;
  for (const [category, aliases] of Object.entries(CATEGORY_ALIASES)) {
    if (aliases.some((alias) => normalizeText(alias) === text)) return category;
  }
  const trimmed = String(raw).trim();
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

// Vestiging koppelen, binnen het land. Geeft de vestigingsnaam terug, of "".
export function matchLocation(raw, country, locations, learned = {}) {
  const text = normalizeText(raw);
  if (text === "") return "";
  const key = `${country}|${text}`;
  if (learned.location?.[key]) return learned.location[key];

  const candidates = locations.filter((location) => !country || location.country === country);
  for (const location of candidates) {
    const names = [location.name, location.id, ...(LOCATION_ALIASES[location.id] ?? [])].map(normalizeText);
    if (names.includes(text)) return location.name;
  }
  // "Boon Edam Deutschland GmbH, Kaarst" bevat "kaarst".
  for (const location of candidates) {
    const names = [location.id, ...(LOCATION_ALIASES[location.id] ?? [])].map(normalizeText);
    if (names.some((name) => name.length > 3 && containsWord(text.replace(/[,()-]/g, " "), name))) {
      return location.name;
    }
  }
  return "";
}

// Een rol of skill koppelen op naam, ESCO-naam of een eerdere koppeling.
// kind = "role" of "skill". Geeft het id terug, of null als onbekend.
export function matchItem(raw, items, kind, learned = {}) {
  const text = normalizeText(raw);
  if (text === "") return null;
  if (learned[kind]?.[text] !== undefined) return learned[kind][text];

  const found = items.find(
    (item) => normalizeText(item.name) === text || (item.escoTitle && normalizeText(item.escoTitle) === text)
  );
  return found ? found.id : null;
}

// ---------- Alle rijen controleren ----------

// Zet de ruwe rijen om naar medewerkers, met per rij een status:
// - "ok":        klaar om te importeren
// - "warning":   kan geïmporteerd worden, maar iets is overgeslagen
// - "error":     kan niet geïmporteerd worden (bijv. geen e-mail)
// - "duplicate": bestaat al (zelfde e-mailadres)
// Daarnaast een overzicht van waarden die het portaal niet kent ("unresolved"),
// zodat je ze in één keer kunt koppelen.
//
// choices = wat de gebruiker in dit scherm koppelt (gaat vóór "learned").
export function buildImportRows({ rows, headerIndex, mapping, nameOrder, context, choices }) {
  const { countries, locations, jobRoles, skills, employees } = context;
  const learned = mergeChoices(context.learned, choices);
  const existingEmails = new Set(employees.map((employee) => String(employee.email ?? "").trim().toLowerCase()));
  const seenEmails = new Set();
  const unresolved = { country: new Map(), location: new Map(), role: new Map(), skill: new Map() };
  const note = (kind, key, label) => {
    const entry = unresolved[kind].get(key) ?? { key, label, count: 0 };
    entry.count += 1;
    unresolved[kind].set(key, entry);
  };

  const result = rows.slice(headerIndex + 1).map((cells, index) => {
    // Alle cellen van één veld samen (rollen/skills mogen uit meerdere kolommen komen).
    const get = (field) =>
      mapping
        .map((column, columnIndex) => (column.field === field ? cells[columnIndex] ?? "" : ""))
        .filter(Boolean)
        .join("; ");

    const errors = [];
    const warnings = [];
    let hasUnresolvedLinks = false;

    // Land eerst: dat bepaalt hoe we de naam splitsen (tussenvoegsels).
    const rawCountry = get("country");
    let country = matchCountry(rawCountry, countries, learned);
    if (country === "ignore") country = "";
    if (rawCountry === "") {
      errors.push("Geen land ingevuld");
    } else if (country === "") {
      // Kent de browser het land wel, maar staat het niet in het portaal?
      const known = dutchCountryName(findCountryCode(rawCountry));
      errors.push(known
        ? `${known} staat nog niet bij Instellingen > Landen en vestigingen ("${rawCountry}")`
        : `Land onbekend: "${rawCountry}"`);
      note("country", normalizeText(rawCountry), rawCountry);
    }
    const dutch = country === "Nederland" || country === "België";

    // Namen.
    let firstName = get("firstName");
    let middleName = get("middleName");
    let lastName = get("lastName");
    const fullName = get("fullName");
    if ((!firstName || !lastName) && fullName) {
      const familyNameFirst = nameOrder === "last-first";
      const split = splitFullName(fullName, { familyNameFirst, dutch });
      firstName ||= split.firstName;
      lastName ||= split.lastName;
      middleName ||= split.middleName;
    }
    if (dutch && !middleName && lastName) {
      ({ middleName, lastName } = splitDutchPrefix(lastName));
    }
    firstName = fixCase(firstName);
    lastName = fixCase(lastName);
    middleName = middleName.toLowerCase();
    if (!firstName) errors.push("Geen voornaam");
    if (!lastName) errors.push("Geen achternaam");

    // E-mail.
    const email = get("email").trim().toLowerCase();
    let isDuplicate = false;
    if (!email) {
      errors.push("Geen e-mailadres");
    } else if (!isValidEmail(email)) {
      errors.push(`Ongeldig e-mailadres: "${email}"`);
    } else if (existingEmails.has(email)) {
      isDuplicate = true;
      warnings.push("Bestaat al in het portaal (zelfde e-mailadres)");
    } else if (seenEmails.has(email)) {
      isDuplicate = true;
      warnings.push("Staat dubbel in dit bestand");
    }
    seenEmails.add(email);

    // Vestiging (niet verplicht).
    const rawLocation = get("location");
    let location = "";
    if (rawLocation && country) {
      location = matchLocation(rawLocation, country, locations, learned);
      if (location === "ignore") {
        location = "";
      } else if (location === "") {
        hasUnresolvedLinks = true;
        warnings.push(`Vestiging onbekend: "${rawLocation}" (blijft leeg)`);
        note("location", `${country}|${normalizeText(rawLocation)}`, `${rawLocation} (${country})`);
      }
    }

    // Rollen en skills.
    const roleIds = [];
    for (const raw of splitList(get("roles"))) {
      const id = matchItem(raw, jobRoles, "role", learned);
      if (id === "ignore") continue;
      if (id === null) {
        hasUnresolvedLinks = true;
        warnings.push(`Rol onbekend: "${raw}"`);
        note("role", normalizeText(raw), raw);
      } else if (!roleIds.includes(id)) {
        roleIds.push(id);
      }
    }
    const extraSkillIds = [];
    for (const raw of splitList(get("skills"))) {
      const id = matchItem(raw, skills, "skill", learned);
      if (id === "ignore") continue;
      if (id === null) {
        hasUnresolvedLinks = true;
        warnings.push(`Skill onbekend: "${raw}"`);
        note("skill", normalizeText(raw), raw);
      } else if (!extraSkillIds.includes(id)) {
        extraSkillIds.push(id);
      }
    }
    if (roleIds.length === 0) warnings.push("Geen rol");

    // De standaard skills van de rollen komen er altijd bij.
    const roleSkillIds = jobRoles
      .filter((role) => roleIds.includes(role.id))
      .flatMap((role) => role.defaultSkills);
    const skillIds = [...new Set([...roleSkillIds, ...extraSkillIds])];

    let status = "ok";
    if (errors.length > 0) status = "error";
    else if (isDuplicate) status = "duplicate";
    else if (warnings.length > 0) status = "warning";

    return {
      // Rijnummer zoals in Excel (kopregel + 1, en Excel begint bij 1).
      line: headerIndex + index + 2,
      firstName,
      middleName,
      lastName,
      email,
      country,
      location,
      roleIds,
      skillIds,
      status,
      hasUnresolvedLinks,
      messages: [...errors, ...warnings],
    };
  });

  return { rows: result, unresolved };
}

// Eerdere koppelingen + keuzes van nu samen (keuzes van nu winnen).
function mergeChoices(learned = {}, choices = {}) {
  const merged = {};
  for (const kind of ["country", "location", "role", "skill"]) {
    merged[kind] = { ...(learned[kind] ?? {}), ...(choices[kind] ?? {}) };
  }
  return merged;
}
