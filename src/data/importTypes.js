// De soorten import die het portaal kent.
//
// Alle soorten gebruiken dezelfde pagina (pages/ImportData.jsx) met dezelfde
// 4 stappen. Wat per soort anders is, staat hier:
// - fields:        welke velden je kunt koppelen, met de woorden waarmee een
//                  kolomkop herkend wordt (in veel talen)
// - checkMapping:  wat er minimaal gekoppeld moet zijn
// - build:         de rijen controleren (status per rij, onbekende waarden)
// - options:       de keuzes bij "Koppel onbekende waarden"
// - columns:       welke kolommen je ziet bij "Controleren"
// - toSave:        wat er per rij naar App.jsx gaat om op te slaan
//
// Wil je later nog iets importeerbaar maken? Voeg hier een soort toe en een
// route in App.jsx.

import {
  FIELD_ALIASES,
  IMPORT_FIELDS,
  ROLE_FIELD_ALIASES,
  SKILL_FIELD_ALIASES,
  CERTIFICATE_FIELD_ALIASES,
  LOCATION_FIELD_ALIASES,
} from "./importAliases.js";
import { buildImportRows } from "../utils/importMatching.js";
import {
  buildRoleRows,
  buildSkillRows,
  buildCertificateRows,
  buildLocationRows,
} from "../utils/importBuilders.js";
import { allCountries } from "../utils/worldCountries.js";

// Hulpje: velden met hun herkenningswoorden.
function withAliases(fields, aliases) {
  return fields.map((field) => ({ ...field, aliases: aliases[field.key] ?? [] }));
}

// Hulpje: welke velden ontbreken er? Geeft een lijst met meldingen.
function missing(mapped, required) {
  return required.filter(({ field }) => !mapped(field)).map(({ message }) => message);
}

const NAME_NOTE = "Meerdere skills in één cel scheid je met ; of ,";
const NO_SAVE_NOTE = "Er wordt niets opgeslagen voordat je alles hebt gecontroleerd.";

const importTypes = {
  // ---------- Medewerkers ----------
  employees: {
    title: "Medewerkers importeren",
    intro: "Voeg veel medewerkers tegelijk toe met een Excel- of CSV-bestand, uit elk land.",
    noun: { one: "medewerker", many: "medewerkers" },
    finishLabel: "Naar medewerkers",
    fields: withAliases(IMPORT_FIELDS, FIELD_ALIASES),
    multiFields: ["roles", "skills"],
    usesNameOrder: true,
    examples: ["Vorname", "Prénom", "First name"],
    notes: [
      "Verplicht per medewerker: voornaam, achternaam, e-mailadres en land.",
      "Landen mogen in elke taal of als landcode (DE, Deutschland, Allemagne, 德国).",
      "Meerdere rollen of skills in één cel scheid je met ; of ,",
      "Gevoelige kolommen zoals geboortedatum, BSN, adres of salaris worden altijd genegeerd en nooit opgeslagen.",
      NO_SAVE_NOTE,
    ],
    template: [
      ["Voornaam", "Tussenvoegsel", "Achternaam", "E-mailadres", "Land", "Vestiging", "Rollen", "Skills"],
      ["Piet", "van der", "Berg", "piet.vanderberg@boonedam.com", "Nederland", "Edam (hoofdkantoor)", "HR Manager", "Communicatie"],
      ["Anna", "", "Müller", "anna.mueller@boonedam.com", "DE", "Kaarst", "IT Support; Project Manager", ""],
    ],
    checkMapping: (mapped) => [
      ...(!(mapped("firstName") && mapped("lastName")) && !mapped("fullName")
        ? ["Koppel een kolom voor de naam: Voornaam én Achternaam, of Volledige naam."]
        : []),
      ...missing(mapped, [
        { field: "email", message: "Koppel een kolom voor het e-mailadres." },
        { field: "country", message: "Koppel een kolom voor het land." },
      ]),
    ],
    build: buildImportRows,
    unresolvedTitles: {
      country: "Onbekende landen (verplicht om te koppelen)",
      location: "Onbekende vestigingen",
      role: "Onbekende rollen",
      skill: "Onbekende skills",
    },
    requiredKinds: ["country"],
    options: ({ countries, locations, jobRoles, skills }) => ({
      country: () => countries.map((country) => ({ value: country.name, label: country.name })),
      location: (key) => locations
        .filter((location) => location.country === key.split("|")[0])
        .map((location) => ({ value: location.name, label: location.name })),
      role: () => jobRoles.map((role) => ({ value: role.id, label: role.name })),
      skill: () => skills.map((skill) => ({ value: skill.id, label: skill.name })),
    }),
    // Rollen en skills zijn nummers (id's uit de database).
    numericKinds: ["role", "skill"],
    columns: [
      { label: "Naam", value: (row) => [row.firstName, row.middleName, row.lastName].filter(Boolean).join(" ") },
      { label: "E-mail", value: (row) => row.email },
      { label: "Land / vestiging", value: (row) => row.country, sub: (row) => row.location },
    ],
    labelOf: (row) => row.email,
    toSave: (row) => ({
      firstName: row.firstName,
      middleName: row.middleName,
      lastName: row.lastName,
      email: row.email,
      country: row.country,
      location: row.location,
      roleIds: row.roleIds,
      skillIds: row.skillIds,
    }),
  },

  // ---------- Rollen ----------
  roles: {
    title: "Rollen importeren",
    intro: "Voeg veel rollen tegelijk toe, bijvoorbeeld uit een functiehuis of een lijst van HR.",
    noun: { one: "rol", many: "rollen" },
    finishLabel: "Naar rollen",
    fields: withAliases([
      { key: "name", label: "Naam van de rol" },
      { key: "description", label: "Omschrijving" },
      { key: "skills", label: "Skills" },
      { key: "esco", label: "ESCO-link" },
      { key: "escoCode", label: "ESCO-code" },
    ], ROLE_FIELD_ALIASES),
    multiFields: ["skills"],
    examples: ["Funktion", "Job title", "Poste"],
    notes: [
      "Verplicht per rol: een naam.",
      NAME_NOTE + ". Alleen skills die al in het portaal staan worden gekoppeld.",
      "Een rol die al bestaat (zelfde naam of ESCO-naam) wordt niet dubbel toegevoegd.",
      "Heb je de ESCO-link of -code? Zet die in een eigen kolom, dan blijft de officiële koppeling bewaard en is de naam ook de ESCO-naam.",
      NO_SAVE_NOTE,
    ],
    template: [
      ["Naam", "Omschrijving", "Skills", "ESCO-link", "ESCO-code"],
      ["Deurenmonteur", "Plaatst deuren bij klanten", "deuren bevestigen", "http://data.europa.eu/esco/occupation/0b5e4142-90ad-48a6-8407-ed47b2664954", "7115.2"],
      ["HR Manager", "", "Communicatie", "", ""],
    ],
    checkMapping: (mapped) => missing(mapped, [{ field: "name", message: "Koppel een kolom voor de naam van de rol." }]),
    build: buildRoleRows,
    unresolvedTitles: { skill: "Onbekende skills" },
    requiredKinds: [],
    options: ({ skills }) => ({
      skill: () => skills.map((skill) => ({ value: skill.id, label: skill.name })),
    }),
    numericKinds: ["skill"],
    columns: [
      { label: "Rol", value: (row) => row.data.name, sub: (row) => row.data.description },
      { label: "Skills", value: (row) => `${row.data.skills.length} gekoppeld` },
      { label: "ESCO", value: (row) => row.data.escoCode || (row.data.escoUri ? "link" : "") },
    ],
    labelOf: (row) => row.label,
    toSave: (row) => row.data,
  },

  // ---------- Skills ----------
  skills: {
    title: "Skills importeren",
    intro: "Voeg veel skills tegelijk toe. Een lijst met alleen namen in één kolom is ook goed.",
    noun: { one: "skill", many: "skills" },
    finishLabel: "Naar skills",
    fields: withAliases([
      { key: "name", label: "Naam van de skill" },
      { key: "category", label: "Categorie" },
    ], SKILL_FIELD_ALIASES),
    multiFields: [],
    examples: ["Fähigkeit", "Skill", "Compétence"],
    notes: [
      "Verplicht per skill: een naam.",
      "Categorieën in andere talen worden vertaald: Safety en Sicherheit worden Veiligheid.",
      "Een skill die al bestaat wordt niet dubbel toegevoegd.",
      "Bestand zonder kolomnamen? Kies in stap 2 \"Geen kolomnamen\".",
      NO_SAVE_NOTE,
    ],
    template: [
      ["Skill", "Categorie"],
      ["Draaideuren installeren", "Techniek"],
      ["Veilig werken op hoogte", "Veiligheid"],
      ["Klantgesprekken voeren", "Communicatie"],
    ],
    checkMapping: (mapped) => missing(mapped, [{ field: "name", message: "Koppel een kolom voor de naam van de skill." }]),
    build: buildSkillRows,
    unresolvedTitles: {},
    requiredKinds: [],
    options: () => ({}),
    numericKinds: [],
    columns: [
      { label: "Skill", value: (row) => row.data.name },
      { label: "Categorie", value: (row) => row.data.category },
    ],
    labelOf: (row) => row.label,
    toSave: (row) => row.data,
  },

  // ---------- Certificaten ----------
  certificates: {
    title: "Certificaten importeren",
    intro: "Voeg veel soorten certificaten tegelijk toe, zoals VCA, BHV of eigen trainingen.",
    noun: { one: "certificaat", many: "certificaten" },
    finishLabel: "Naar certificaten",
    fields: withAliases([
      { key: "name", label: "Naam van het certificaat" },
      { key: "category", label: "Categorie" },
      { key: "description", label: "Omschrijving" },
    ], CERTIFICATE_FIELD_ALIASES),
    multiFields: [],
    examples: ["Zertifikat", "Certificate", "Certificat"],
    notes: [
      "Verplicht per certificaat: een naam.",
      "Afkortingen zoals VCA en BHV blijven in hoofdletters.",
      "Categorieën in andere talen worden vertaald: Safety en Sécurité worden Veiligheid.",
      "Een certificaat dat al bestaat wordt niet dubbel toegevoegd.",
      NO_SAVE_NOTE,
    ],
    template: [
      ["Certificaat", "Categorie", "Omschrijving"],
      ["VCA Basis", "Veiligheid", "Basisveiligheid voor uitvoerende medewerkers"],
      ["Heftruckcertificaat", "Veiligheid", ""],
      ["Draaideur-servicetraining", "Techniek", "Interne training van Boon Edam"],
    ],
    checkMapping: (mapped) => missing(mapped, [{ field: "name", message: "Koppel een kolom voor de naam van het certificaat." }]),
    build: buildCertificateRows,
    unresolvedTitles: {},
    requiredKinds: [],
    options: () => ({}),
    numericKinds: [],
    columns: [
      { label: "Certificaat", value: (row) => row.data.name, sub: (row) => row.data.description },
      { label: "Categorie", value: (row) => row.data.category },
    ],
    labelOf: (row) => row.label,
    toSave: (row) => row.data,
  },

  // ---------- Landen en vestigingen ----------
  locations: {
    title: "Landen en vestigingen importeren",
    intro: "Voeg landen en vestigingen tegelijk toe. Landnamen mogen in elke taal of als landcode.",
    noun: { one: "regel", many: "regels" },
    finishLabel: "Naar landen en vestigingen",
    fields: withAliases([
      { key: "country", label: "Land" },
      { key: "location", label: "Vestiging" },
    ], LOCATION_FIELD_ALIASES),
    multiFields: [],
    examples: ["Land", "Country", "Pays"],
    notes: [
      "Verplicht per regel: een land. De vestiging mag leeg zijn, dan wordt alleen het land toegevoegd.",
      "Elk land van de wereld wordt herkend, in 18 talen en als landcode: España, Spain, ES en 西班牙 worden allemaal Spanje.",
      "Een land of vestiging die al bestaat wordt niet dubbel toegevoegd.",
      NO_SAVE_NOTE,
    ],
    template: [
      ["Land", "Vestiging"],
      ["España", "Madrid"],
      ["DE", "Kaarst"],
      ["Österreich", ""],
    ],
    checkMapping: (mapped) => missing(mapped, [{ field: "country", message: "Koppel een kolom voor het land." }]),
    build: buildLocationRows,
    unresolvedTitles: { newCountry: "Landen die niet herkend worden" },
    requiredKinds: [],
    options: () => ({
      newCountry: () => [
        { value: "asis", label: "Toevoegen zoals geschreven" },
        ...allCountries().map((country) => ({ value: country.name, label: country.name })),
      ],
    }),
    numericKinds: [],
    columns: [
      { label: "Land", value: (row) => row.data.country?.name },
      { label: "Vestiging", value: (row) => row.data.location },
    ],
    labelOf: (row) => row.label,
    toSave: (row) => row.data,
  },
};

export default importTypes;
