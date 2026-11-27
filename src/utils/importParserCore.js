// CSV en tekst lezen, zonder Excel. Los bestand zodat de tests (Node)
// het kunnen gebruiken; Excel lezen kan alleen in de browser.

// Leest de bytes als tekst en kiest zelf de juiste tekenset.
export function decodeText(buffer) {
  const bytes = new Uint8Array(buffer);

  // UTF-16 herken je aan de eerste twee bytes (de "BOM").
  if (bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder("utf-16le").decode(bytes);
  }
  if (bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder("utf-16be").decode(bytes);
  }

  try {
    // "fatal: true" = geef een fout als het geen geldige UTF-8 is.
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes).replace(/^﻿/, "");
  } catch {
    // Geen geldige UTF-8: waarschijnlijk een oud Windows/Excel-bestand.
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

// Welk scheidingsteken gebruikt dit bestand? We tellen in de eerste regels
// hoe vaak elk teken voorkomt (buiten aanhalingstekens). Het teken dat in de
// meeste regels voorkomt, en dan steeds even vaak, wint. Een titelregel
// bovenaan zonder scheidingstekens telt dus niet mee.
export function detectDelimiter(text) {
  const candidates = [";", ",", "\t", "|"];
  const lines = text.split(/\r?\n/).filter((line) => line.trim() !== "").slice(0, 20);

  let best = ",";
  let bestScore = 0;
  for (const delimiter of candidates) {
    const counts = lines.map((line) => countOutsideQuotes(line, delimiter)).filter((count) => count > 0);
    // In minder dan de helft van de regels? Dan is het geen scheidingsteken.
    if (counts.length === 0 || counts.length < lines.length / 2) continue;
    // Hoe vaak komt het meest voorkomende aantal voor (bijv. 7 keer ";" per regel)?
    const frequency = {};
    for (const count of counts) frequency[count] = (frequency[count] ?? 0) + 1;
    const [commonCount, times] = Object.entries(frequency).sort((a, b) => b[1] - a[1])[0];
    const score = times * 100 + Number(commonCount);
    if (score > bestScore) {
      bestScore = score;
      best = delimiter;
    }
  }
  return best;
}

function countOutsideQuotes(line, character) {
  let count = 0;
  let inQuotes = false;
  for (const char of line) {
    if (char === '"') inQuotes = !inQuotes;
    else if (char === character && !inQuotes) count += 1;
  }
  return count;
}

// CSV-tekst omzetten naar rijen. Houdt rekening met tekst tussen
// aanhalingstekens, waarin ook het scheidingsteken of een enter mag staan:
// "Jansen, Piet" blijft één cel.
export function parseCsv(text, delimiter = detectDelimiter(text)) {
  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];

    if (inQuotes) {
      if (char === '"' && text[index + 1] === '"') {
        cell += '"'; // twee aanhalingstekens = één echt aanhalingsteken
        index += 1;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        cell += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === delimiter) {
      row.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[index + 1] === "\n") index += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return cleanRows(rows);
}

// Alle cellen naar nette tekst, en lege rijen weg.
export function cleanRows(rows) {
  return rows
    .map((row) => row.map(cellToText))
    .filter((row) => row.some((cell) => cell !== ""));
}

function cellToText(value) {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).replace(/\s+/g, " ").trim();
}

