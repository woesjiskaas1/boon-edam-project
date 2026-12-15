// Algemeen importeren: per tabblad raden wat erin staat, en de volgorde
// bepalen waarin alles geïmporteerd moet worden.
// Gewone functies zonder React (zie tests/importDetect.test.js).

import importTypes from "../data/importTypes.js";
import { findHeaderRow, guessMapping, normalizeText, splitList } from "./importMatching.js";

// De volgorde waarin we importeren. Wat later komt, heeft het eerdere nodig:
// rollen hebben skills nodig, medewerkers hebben landen, rollen en skills nodig.
export const IMPORT_ORDER = ["locations", "skills", "certificates", "roles", "employees"];

// Woorden in de naam van een tabblad die verraden wat erin staat.
const SHEET_NAME_WORDS = {
  employees: ["medewerker", "personeel", "employee", "staff", "people", "mitarbeiter", "personal", "employe", "empleado", "员工"],
  roles: ["rol", "functie", "role", "job", "funktion", "fonction", "puesto", "职位"],
  skills: ["skill", "vaardigheid", "competentie", "fahigkeit", "kompetenz", "competence", "技能"],
  certificates: ["certificaat", "certificaten", "certificate", "diploma", "zertifikat", "certificat", "证书"],
  locations: ["land", "vestiging", "country", "location", "office", "standort", "pays", "site", "国家"],
};

// Welke kolommen van deze soort herkent het portaal in dit tabblad?
export function analyseSheet(sheet, type) {
  const config = importTypes[type];
  const aliases = Object.fromEntries(config.fields.map((field) => [field.key, field.aliases]));
  const headerIndex = findHeaderRow(sheet.rows, aliases);
  const mapping = guessMapping(sheet.rows[headerIndex] ?? [], aliases, config.multiFields);
  const mappingProblems = config.checkMapping((field) => mapping.some((column) => column.field === field));
  return {
    headerIndex,
    mapping,
    mappingProblems,
    recognized: mapping.filter((column) => column.field).length,
    // Zijn de verplichte kolommen er? Anders kan het deze soort niet zijn.
    complete: mappingProblems.length === 0,
  };
}

// Raad de soort van één tabblad. Geeft "" als niets past (= overslaan).
// Score = aantal herkende kolommen, +3 als de naam van het tabblad erbij past.
// Alleen soorten waarvan de verplichte kolommen er zijn, tellen mee.
export function detectSheetType(sheet) {
  const sheetName = normalizeText(sheet.name);
  let best = { type: "", score: 0 };
  for (const type of IMPORT_ORDER) {
    const { recognized, complete } = analyseSheet(sheet, type);
    if (!complete) continue;
    const nameBonus = SHEET_NAME_WORDS[type].some((word) => sheetName.includes(word)) ? 3 : 0;
    const score = recognized + nameBonus;
    if (score > best.score) best = { type, score };
  }
  return best.type;
}

// Rollen en skills die in een medewerkerslijst staan, als nieuwe tabbladen.
// Zo kun je ze eerst aanmaken als ze nog niet bestaan. Wat al bestaat, krijgt
// bij het controleren gewoon "Bestaat al" en wordt niet dubbel aangemaakt.
export function extractRolesAndSkills(sheet) {
  const { headerIndex, mapping } = analyseSheet(sheet, "employees");
  const collect = (field) => {
    const found = new Map(); // genormaliseerd -> zoals geschreven
    for (const cells of sheet.rows.slice(headerIndex + 1)) {
      mapping.forEach((column, columnIndex) => {
        if (column.field !== field) return;
        for (const value of splitList(cells[columnIndex])) {
          if (!found.has(normalizeText(value))) found.set(normalizeText(value), value);
        }
      });
    }
    return [...found.values()];
  };
  const roles = collect("roles");
  const skills = collect("skills");
  return {
    roles: roles.length > 0 ? { name: `Rollen uit "${sheet.name}"`, rows: [["Naam"], ...roles.map((role) => [role])] } : null,
    skills: skills.length > 0 ? { name: `Skills uit "${sheet.name}"`, rows: [["Skill"], ...skills.map((skill) => [skill])] } : null,
  };
}

// Het plan: welke tabbladen in welke volgorde.
// plan = [{ sheet, type }] (type "" = overslaan)
// createMissing = rollen en skills uit medewerkerslijsten eerst aanmaken.
export function buildQueue(plan, createMissing) {
  const items = plan.filter((item) => item.type !== "").map((item) => ({ ...item, generated: false }));
  if (createMissing) {
    for (const item of plan.filter((entry) => entry.type === "employees")) {
      const extra = extractRolesAndSkills(item.sheet);
      // source = het tabblad waar ze uit komen, voor op het scherm.
      if (extra.skills) items.push({ sheet: extra.skills, type: "skills", generated: true, source: item.sheet.name });
      if (extra.roles) items.push({ sheet: extra.roles, type: "roles", generated: true, source: item.sheet.name });
    }
  }
  // Sorteren op IMPORT_ORDER. Binnen één soort eerst de echte tabbladen,
  // dan de gemaakte (die zijn dan grotendeels al "Bestaat al").
  return items.sort((a, b) =>
    IMPORT_ORDER.indexOf(a.type) - IMPORT_ORDER.indexOf(b.type) || Number(a.generated) - Number(b.generated)
  );
}

// Namen van de soorten, voor op het scherm.
export const TYPE_LABELS = {
  locations: "Landen en vestigingen",
  skills: "Skills",
  certificates: "Certificaten",
  roles: "Rollen",
  employees: "Medewerkers",
};
