// Woordenlijsten voor het importeren van medewerkers.
// Bestanden komen uit allerlei landen, dus dezelfde kolom of hetzelfde land
// kan op veel manieren geschreven zijn. Alles staat hier in kleine letters
// en zonder accenten (zie normalizeText in utils/importMatching.js).
//
// Wil je een nieuwe schrijfwijze toevoegen? Zet hem in de juiste lijst.
// Bij het importeren kun je ook zelf koppelen; die keuzes onthoudt de browser.

// ---------- Kolomnamen ----------
// Per veld: hoe de kolomkop in verschillende talen kan heten.
// NL, EN, DE, FR, ES, IT, PL, SV, NO en Chinees.
export const FIELD_ALIASES = {
  firstName: [
    "voornaam", "voornamen", "roepnaam", "first name", "firstname", "first_name",
    "given name", "forename", "vorname", "rufname", "prenom", "nombre", "nome",
    "imie", "fornamn", "fornavn", "名", "名字",
  ],
  middleName: [
    "tussenvoegsel", "tussenvoegsels", "voorvoegsel", "middle name", "middlename",
    "middle_name", "namenszusatz", "particule",
  ],
  lastName: [
    "achternaam", "familienaam", "geslachtsnaam", "surname", "last name", "lastname",
    "last_name", "family name", "nachname", "familienname", "nom", "nom de famille",
    "apellido", "apellidos", "cognome", "nazwisko", "efternamn", "etternavn", "姓", "姓氏",
  ],
  fullName: [
    "naam", "volledige naam", "name", "full name", "fullname", "employee name",
    "medewerker", "werknemer", "mitarbeiter", "vollstandiger name", "nom complet",
    "nombre completo", "nome completo", "imie i nazwisko", "namn", "navn", "姓名",
  ],
  email: [
    "e-mail", "email", "e mail", "e-mailadres", "emailadres", "mailadres", "mail",
    "email address", "e-mail address", "e-mail-adresse", "adresse e-mail", "courriel",
    "correo", "correo electronico", "posta elettronica", "e-post", "epost",
    "邮箱", "电子邮件", "电子邮箱",
  ],
  country: [
    "land", "country", "country code", "countrycode", "landcode", "staat", "pays",
    "pais", "paese", "kraj", "nation", "国家", "国家/地区",
  ],
  location: [
    "vestiging", "locatie", "werkplek", "kantoor", "standort", "niederlassung", "filiale",
    "site", "location", "office", "branch", "work location", "etablissement",
    "site de travail", "sede", "oficina", "ubicacion", "lokalizacja", "kontor",
    "办公地点", "工作地点", "city", "stad", "plaats", "stadt", "ville", "ciudad", "citta",
  ],
  roles: [
    "rol", "rollen", "functie", "functies", "functietitel", "job title", "jobtitle",
    "job", "role", "roles", "position", "title", "jobtitel", "beruf", "stelle", "berufsbezeichnung",
    "funktion", "funktionsbezeichnung", "taetigkeit", "tatigkeit",
    "fonction", "poste", "intitule du poste", "puesto", "cargo", "ruolo", "mansione",
    "stanowisko", "befattning", "stilling", "职位", "岗位", "职务",
  ],
  skills: [
    "skills", "skill", "vaardigheden", "competenties", "kennis", "fahigkeiten",
    "kompetenzen", "kenntnisse", "competences", "habilidades", "competencias",
    "competenze", "umiejetnosci", "kompetenser", "ferdigheter", "技能",
  ],
};

// De velden die je kunt kiezen bij "Kolommen koppelen", met uitleg.
export const IMPORT_FIELDS = [
  { key: "firstName", label: "Voornaam" },
  { key: "middleName", label: "Tussenvoegsel" },
  { key: "lastName", label: "Achternaam" },
  { key: "fullName", label: "Volledige naam (wordt gesplitst)" },
  { key: "email", label: "E-mailadres" },
  { key: "country", label: "Land" },
  { key: "location", label: "Vestiging" },
  { key: "roles", label: "Rol(len)" },
  { key: "skills", label: "Skills" },
];

// ---------- Gevoelige kolommen ----------
// Deze gegevens slaat het portaal NOOIT op (privacy / AVG). Herkent het een
// kolom met een van deze woorden, dan wordt die altijd genegeerd.
export const SENSITIVE_WORDS = [
  "geboorte", "leeftijd", "age", "birth", "dob", "geburt", "naissance", "nacimiento",
  "nascita", "urodzenia", "bsn", "burgerservicenummer", "sofi", "ssn", "social security",
  "national insurance", "personalausweis", "ausweis", "passport", "paspoort", "id number",
  "identiteit", "iban", "bank", "rekeningnummer", "salaris", "salary", "loon", "gehalt",
  "salaire", "salario", "stipendio", "nationaliteit", "nationality", "staatsangehorigkeit",
  "nationalite", "geslacht", "gender", "sex", "geschlecht", "sexe", "religie", "religion",
  "adres", "address", "anschrift", "adresse", "direccion", "indirizzo", "straat", "street",
  "postcode", "zip", "telefoon", "phone", "mobiel", "mobile", "tel", "handy", "telefono",
  "telephone", "telefon", "telefonnummer", "handynummer", "mobilnummer", "gsm", "steuer", "tax", "belasting", "身份证", "出生", "电话", "地址",
];

// ---------- Landen ----------
// Per land (zelfde naam als in countries.js): andere schrijfwijzen, landcodes
// (ISO 2 en 3 letters) en de naam in andere talen.
export const COUNTRY_ALIASES = {
  "Australië": ["au", "aus", "australia", "australie", "australien", "澳大利亚"],
  "België": ["be", "bel", "belgium", "belgie", "belgien", "belgique", "belgica", "belgio", "belgia", "比利时"],
  "China": ["cn", "chn", "prc", "people's republic of china", "peoples republic of china", "chine", "volksrepublik china", "中国", "中华人民共和国"],
  "Duitsland": ["de", "deu", "ger", "germany", "deutschland", "allemagne", "alemania", "germania", "niemcy", "tyskland", "德国"],
  "Frankrijk": ["fr", "fra", "france", "frankreich", "francia", "francja", "frankrike", "法国"],
  "Hongkong": ["hk", "hkg", "hong kong", "hong kong sar", "hongkong sar", "香港"],
  "India": ["in", "ind", "indien", "inde", "印度"],
  "Ierland": ["ie", "irl", "ireland", "irland", "irlande", "irlanda", "eire", "爱尔兰"],
  "Maleisië": ["my", "mys", "malaysia", "maleisie", "malaisie", "malasia", "马来西亚"],
  "Nederland": ["nl", "nld", "netherlands", "the netherlands", "holland", "niederlande", "pays-bas", "paises bajos", "paesi bassi", "holandia", "nederlanderna", "nederland", "荷兰"],
  "Noorwegen": ["no", "nor", "norway", "norwegen", "norvege", "noruega", "norge", "挪威"],
  "Verenigde Arabische Emiraten": ["ae", "are", "uae", "vae", "united arab emirates", "emirates", "vereinigte arabische emirate", "emirats arabes unis", "emiratos arabes unidos", "阿联酋"],
  "Verenigd Koninkrijk": ["gb", "gbr", "uk", "united kingdom", "great britain", "britain", "england", "scotland", "wales", "engeland", "groot-brittannie", "vereinigtes konigreich", "royaume-uni", "reino unido", "regno unito", "英国"],
  "Verenigde Staten": ["us", "usa", "united states", "united states of america", "america", "amerika", "vereinigte staaten", "etats-unis", "estados unidos", "stati uniti", "美国"],
  "Zweden": ["se", "swe", "sweden", "schweden", "suede", "suecia", "sverige", "瑞典"],
};

// ---------- Vestigingen ----------
// Per vestiging (id uit locations.js): plaatsnamen en schrijfwijzen die in
// bestanden voorkomen. Een stad in de buurt telt ook (bijv. Oslo -> Lysaker).
export const LOCATION_ALIASES = {
  edam: ["edam", "boon edam", "hoofdkantoor", "head office", "headquarters", "hq"],
  herentals: ["herentals"],
  kaarst: ["kaarst", "dusseldorf"],
  garges: ["garges", "garges-les-gonesse", "garges les gonesse", "paris"],
  dublin: ["dublin"],
  lysaker: ["lysaker", "oslo"],
  solna: ["solna", "stockholm"],
  ashford: ["ashford"],
  raleigh: ["raleigh", "morrisville"],
  lillington: ["lillington", "fabriek", "factory"],
  beijing: ["beijing", "peking", "北京"],
  kowloon: ["kowloon", "九龙", "hong kong"],
  "navi-mumbai": ["navi mumbai", "mumbai", "bombay"],
  "shah-alam": ["shah alam", "kuala lumpur"],
  dubai: ["dubai", "دبي"],
  sydney: ["sydney"],
};

// Tussenvoegsels in Nederlandse (en Vlaamse) achternamen.
// Langste eerst, zodat "van der" vóór "van" wordt gevonden.
export const DUTCH_PREFIXES = [
  "van de", "van der", "van den", "van het", "van 't", "in 't", "in de", "in den",
  "op de", "op den", "op 't", "uit de", "uit den", "de la", "van", "de", "den", "der",
  "het", "'t", "te", "ten", "ter", "la", "le", "d'",
];

// ---------- Kolomnamen voor de andere soorten import ----------
// Zelfde idee als FIELD_ALIASES, maar dan voor rollen, skills, certificaten
// en landen/vestigingen. "Naam" betekent hier de naam van de rol/skill/het certificaat.

const NAME_WORDS = ["naam", "name", "titel", "title", "bezeichnung", "nom", "intitule", "nombre", "nome", "nazwa", "namn", "navn", "名称"];
const DESCRIPTION_WORDS = [
  "omschrijving", "beschrijving", "toelichting", "description", "beschreibung", "descripcion",
  "descrizione", "opis", "beskrivning", "beskrivelse", "描述", "说明",
];
const CATEGORY_WORDS = [
  "categorie", "category", "groep", "soort", "type", "kategorie", "categorie", "categoria",
  "kategoria", "kategori", "类别", "分类",
];
const ESCO_WORDS = ["esco", "esco uri", "esco link", "esco-link", "esco url"];
const ESCO_CODE_WORDS = ["esco code", "esco-code", "escocode", "isco", "isco code", "isco-code"];

export const ROLE_FIELD_ALIASES = {
  name: [...NAME_WORDS, ...FIELD_ALIASES.roles],
  description: DESCRIPTION_WORDS,
  skills: FIELD_ALIASES.skills,
  esco: ESCO_WORDS,
  escoCode: ESCO_CODE_WORDS,
};

export const SKILL_FIELD_ALIASES = {
  name: [...NAME_WORDS, ...FIELD_ALIASES.skills, "vaardigheid", "competentie", "fahigkeit", "kompetenz", "competence", "habilidad", "competenza"],
  category: CATEGORY_WORDS,
};

export const CERTIFICATE_FIELD_ALIASES = {
  name: [
    ...NAME_WORDS, "certificaat", "certificaten", "diploma", "certificate", "certification",
    "zertifikat", "nachweis", "certificat", "certificado", "certificato", "certyfikat", "certifikat", "证书",
  ],
  category: CATEGORY_WORDS,
  description: DESCRIPTION_WORDS,
};

export const LOCATION_FIELD_ALIASES = {
  country: FIELD_ALIASES.country,
  location: FIELD_ALIASES.location,
};

// ---------- Categorieën ----------
// Een categorie uit een buitenlands bestand ("Safety", "Sicherheit") koppelen
// aan de Nederlandse categorie die het portaal al gebruikt.
export const CATEGORY_ALIASES = {
  Veiligheid: [
    "veiligheid", "safety", "security", "health and safety", "hse", "sicherheit", "arbeitssicherheit",
    "securite", "seguridad", "sicurezza", "bezpieczenstwo", "sakerhet", "sikkerhet", "安全",
  ],
  Techniek: [
    "techniek", "technisch", "technical", "technology", "engineering", "technik", "technique",
    "tecnica", "technika", "teknik", "teknisk", "技术",
  ],
  Communicatie: [
    "communicatie", "communication", "kommunikation", "comunicacion", "comunicazione",
    "komunikacja", "kommunikasjon", "沟通", "交流",
  ],
  Organisatie: [
    "organisatie", "organisation", "organization", "organisation", "organizacion",
    "organizzazione", "organizacja", "organisasjon", "组织",
  ],
  "Interne systemen": [
    "interne systemen", "internal systems", "it systems", "systems", "interne systeme",
    "systemes internes", "sistemas internos", "sistemi interni", "内部系统",
  ],
};
