// Alle landen van de wereld herkennen, in veel talen tegelijk.
//
// We hoeven hiervoor geen lange lijst zelf te typen: de browser kent alle
// landnamen al via Intl.DisplayNames. Voor elke landcode (AA t/m ZZ) vragen
// we de naam op in een aantal talen. Zo weten we dat "Österreich", "Austria",
// "Autriche" en "奥地利" allemaal landcode AT zijn, en dat dat in het
// Nederlands "Oostenrijk" heet.

import { normalizeText } from "./importMatching.js";
import { COUNTRY_ALIASES } from "../data/importAliases.js";

// De talen waarin we landnamen herkennen.
const LANGUAGES = ["nl", "en", "de", "fr", "es", "it", "pt", "pl", "sv", "nb", "da", "fi", "tr", "zh", "ja", "ko", "ar", "ru"];

// Codes die geen echt land zijn (EU, VN, testcodes) of niet meer bestaan.
const NOT_A_COUNTRY = new Set([
  "EU", "EZ", "UN", "UK", "QO", "XA", "XB", "ZZ", "AN", "BU", "CS", "DD", "FX", "NT", "SU", "TP", "YD", "YU", "ZR", "QU",
  // Deprecated or special-purpose CLDR region codes that duplicate real countries.
  "AC", "CP", "CQ", "DG", "DY", "EA", "HV", "IC", "NH", "RH", "TA", "VD", "XK",
]);

let cache = null;

// Eén keer opbouwen, daarna onthouden (het is ~250 landen x 18 talen).
function buildIndex() {
  const dutch = new Intl.DisplayNames(["nl"], { type: "region", fallback: "none" });
  const namesByCode = new Map(); // "AT" -> "Oostenrijk"
  const codeByName = new Map(); // "osterreich" -> "AT"

  const displayNames = LANGUAGES.map((language) => new Intl.DisplayNames([language], { type: "region", fallback: "none" }));
  for (let first = 65; first <= 90; first += 1) {
    for (let second = 65; second <= 90; second += 1) {
      const code = String.fromCharCode(first, second);
      if (NOT_A_COUNTRY.has(code)) continue;
      const dutchName = dutch.of(code);
      if (!dutchName || dutchName === code) continue;
      namesByCode.set(code, dutchName);
      for (const names of displayNames) {
        const name = names.of(code);
        // De eerste taal die een naam claimt, wint.
        if (name && !codeByName.has(normalizeText(name))) codeByName.set(normalizeText(name), code);
      }
    }
  }

  // Onze eigen extra schrijfwijzen (ISO-codes met 3 letters, "Holland", "UK"...).
  const dutchToCode = new Map([...namesByCode].map(([code, name]) => [normalizeText(name), code]));
  for (const [dutchName, aliases] of Object.entries(COUNTRY_ALIASES)) {
    const code = dutchToCode.get(normalizeText(dutchName));
    if (!code) continue;
    for (const alias of aliases) {
      if (!codeByName.has(normalizeText(alias))) codeByName.set(normalizeText(alias), code);
    }
  }
  return { namesByCode, codeByName };
}

function index() {
  if (cache === null) cache = buildIndex();
  return cache;
}

// "Österreich" -> "AT", "de" -> "DE", "Narnia" -> "".
export function findCountryCode(raw) {
  const text = normalizeText(raw);
  if (text === "") return "";
  const { namesByCode, codeByName } = index();
  // Twee letters: eerst kijken of het een landcode is ("DE", "nl").
  if (/^[a-z]{2}$/.test(text) && namesByCode.has(text.toUpperCase())) return text.toUpperCase();
  return codeByName.get(text) ?? "";
}

// "AT" -> "Oostenrijk"
export function dutchCountryName(code) {
  return index().namesByCode.get(String(code).toUpperCase()) ?? "";
}

// Alle landen van de wereld, in het Nederlands en op alfabet.
// Voor de keuzelijst "Koppel aan land" bij het importeren van landen.
export function allCountries() {
  return [...index().namesByCode]
    .map(([code, name]) => ({ code: code.toLowerCase(), name }))
    .sort((a, b) => a.name.localeCompare(b.name, "nl"));
}
