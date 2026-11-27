// Een geüpload bestand (CSV of Excel) omzetten naar een tabel:
// een lijst met rijen, en elke rij is een lijst met tekst-cellen.
//
// Lastige punten bij bestanden uit verschillende landen:
// - Scheidingsteken: in Nederland/Duitsland zet Excel vaak ";" tussen de
//   kolommen, in Engelstalige landen ",". Soms ook een tab of "|".
// - Tekenset: moderne bestanden zijn UTF-8, oude Excel-exports vaak
//   Windows-1252 (dan worden é, ü, ø anders opgeslagen) of UTF-16.
// - Excel-cellen kunnen getallen of datums zijn in plaats van tekst.

import readExcelFile from "read-excel-file/browser";
import { decodeText, parseCsv, cleanRows } from "./importParserCore.js";

// Bestanden groter dan dit lezen we niet (dan is er waarschijnlijk iets mis).
export const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
export const MAX_ROWS = 10000;

// Het bestand lezen. Geeft een lijst met tabbladen terug:
// [{ name: "Blad1", rows: [["Voornaam", "Achternaam"], ["Jan", "Jansen"]] }]
export async function readImportFile(file) {
  if (file.size > MAX_FILE_SIZE) {
    throw new Error("Dit bestand is groter dan 10 MB. Splits het op in kleinere bestanden.");
  }

  const extension = file.name.split(".").pop().toLowerCase();

  if (extension === "xlsx") {
    try {
      const sheets = await readExcelFile(file);
      return sheets.map((sheet) => ({ name: sheet.sheet, rows: cleanRows(sheet.data) }));
    } catch {
      throw new Error("Dit Excel-bestand kon niet worden gelezen. Sla het opnieuw op als .xlsx of als CSV.");
    }
  }

  if (extension === "xls") {
    throw new Error("Oude Excel-bestanden (.xls) worden niet ondersteund. Open het in Excel en kies Opslaan als > .xlsx of CSV.");
  }

  if (["csv", "txt", "tsv"].includes(extension)) {
    const text = decodeText(await file.arrayBuffer());
    return [{ name: file.name, rows: parseCsv(text) }];
  }

  throw new Error("Kies een .csv-, .txt- of .xlsx-bestand.");
}
