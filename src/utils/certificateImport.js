export const certificateImportFields = [
  { key: "name", label: "Naam", required: true },
  { key: "description", label: "Omschrijving", required: false },
  { key: "category", label: "Categorie", required: false },
  { key: "validity_period_months", label: "Geldigheid (maanden)", required: false },
  { key: "is_active", label: "Actief", required: false },
];

export const maxCertificateImportRows = 500;

const columnAliases = {
  name: ["naam", "name", "certificaat", "certificaatnaam", "naamcertificaat", "certificaattypenaam", "certificatename", "certificatetype", "titel", "title"],
  description: ["omschrijving", "beschrijving", "toelichting", "description", "certificaatomschrijving", "certificatedescription"],
  category: ["categorie", "category", "certificaatcategorie", "certificatecategory"],
  validity_period_months: ["geldigheidmaanden", "geldigheidsduurmaanden", "geldigheidinmaanden", "geldigheidsduur", "geldigheid", "validityperiodmonths", "validitymonths", "monthsvalid"],
  is_active: ["actief", "isactief", "active", "isactive", "status", "certificaatstatus"],
};

function normalizeHeader(value) {
  return value.normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function normalizeCategory(value) {
  return value.trim().normalize("NFC").toLocaleLowerCase("nl");
}

function findDelimiter(text) {
  let start = 0;
  let quoted = false;
  let commas = 0;
  let semicolons = 0;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === '"') quoted = !quoted;
    if (quoted) continue;
    if (character === ",") commas += 1;
    if (character === ";") semicolons += 1;
    if (character === "\n" || character === "\r") {
      if (text.slice(start, index).trim()) break;
      start = index + 1;
    }
  }

  return commas > semicolons ? "," : ";";
}

export function parseCertificateCsv(text) {
  const csv = text.replace(/^\uFEFF/, "");
  if (csv.includes("\0")) throw new Error("Het CSV-bestand bevat een ongeldig teken.");

  const delimiter = findDelimiter(csv);
  let headers;
  const rows = [];
  let cells = [];
  let field = "";
  let fieldState = "start";
  let line = 1;
  let recordLine = 1;
  let recordStart = 0;

  function finishRecord(end) {
    if (csv.slice(recordStart, end).trim()) {
      const record = [...cells, field];
      if (!headers) {
        headers = record.map((header) => header.trim());
        if (!headers.some(Boolean)) throw new Error(`Rij ${recordLine} bevat geen kolomnamen.`);
      } else {
        if (record.length !== headers.length) {
          const actual = record.length === 1 ? "1 veld" : `${record.length} velden`;
          const expected = headers.length === 1 ? "1 veld" : `${headers.length} velden`;
          throw new Error(`Rij ${recordLine} bevat ${actual}. De koprij bevat ${expected}.`);
        }
        if (rows.length >= maxCertificateImportRows) {
          throw new Error(`Een CSV-bestand mag maximaal ${maxCertificateImportRows} certificaten bevatten.`);
        }
        rows.push({ rowNumber: recordLine, cells: record });
      }
    }
    cells = [];
    field = "";
    fieldState = "start";
  }

  for (let index = 0; index < csv.length; index += 1) {
    const character = csv[index];
    if (character === "\r" || character === "\n") {
      const end = index;
      if (character === "\r" && csv[index + 1] === "\n") index += 1;
      line += 1;
      if (fieldState === "quoted") {
        field += "\n";
      } else {
        finishRecord(end);
        recordLine = line;
        recordStart = index + 1;
      }
      continue;
    }

    if (fieldState === "quoted") {
      if (character !== '"') {
        field += character;
      } else if (csv[index + 1] === '"') {
        field += '"';
        index += 1;
      } else {
        fieldState = "closed";
      }
      continue;
    }

    if (character === delimiter) {
      cells.push(field);
      field = "";
      fieldState = "start";
    } else if (character === '"' && fieldState === "start") {
      fieldState = "quoted";
    } else if (character === '"' || fieldState === "closed") {
      throw new Error(`Rij ${recordLine} bevat onjuist geplaatste dubbele aanhalingstekens.`);
    } else {
      field += character;
      fieldState = "unquoted";
    }
  }

  if (fieldState === "quoted") {
    throw new Error(`Rij ${recordLine} bevat een veld met een ontbrekend afsluitend dubbel aanhalingsteken.`);
  }
  finishRecord(csv.length);
  if (!headers) throw new Error("Het CSV-bestand bevat geen koprij.");
  if (!rows.length) throw new Error("Het CSV-bestand bevat geen certificaten onder de koprij.");

  return { headers, rows };
}

export function suggestCertificateMapping(headers) {
  const mapping = {};
  headers.forEach((header, index) => {
    const normalized = normalizeHeader(header);
    const field = certificateImportFields.find(({ key }) => columnAliases[key].includes(normalized));
    if (field && !Object.hasOwn(mapping, field.key)) mapping[field.key] = index;
  });
  return mapping;
}

export function mapCertificateRows(rows, mapping, categoryOverrides = {}) {
  const categories = new Map(Array.from(
    categoryOverrides instanceof Map ? categoryOverrides : Object.entries(categoryOverrides),
    ([category, replacement]) => [normalizeCategory(category), replacement],
  ));

  return rows.map(({ rowNumber, cells }) => {
    const values = {};
    for (const { key } of certificateImportFields) {
      const column = mapping[key];
      if (!Number.isInteger(column) || column < 0 || column >= cells.length) continue;
      const value = cells[column].trim();
      values[key] = key === "category" ? categories.get(normalizeCategory(value)) ?? value : value;
    }

    return { rowNumber, values };
  });
}

export function getUnknownCertificateCategories(mappedRows, categories) {
  const known = new Set(categories.map(normalizeCategory));
  const unknown = new Map();
  for (const { values } of mappedRows) {
    const category = values.category?.trim();
    if (!category) continue;
    const normalized = normalizeCategory(category);
    if (!known.has(normalized) && !unknown.has(normalized)) unknown.set(normalized, category);
  }
  return [...unknown.values()];
}
