import { writeFile } from "node:fs/promises";
import { allCountries } from "../src/utils/worldCountries.js";

// Intl also exposes a few historical or special-purpose region identifiers.
const excludedCodes = new Set(["ac", "cp", "cq", "dg", "dy", "ea", "hv", "ic", "nh", "rh", "ta", "vd", "xk"]);
const uniqueCountries = new Map();
for (const country of allCountries()) {
  if (!excludedCodes.has(country.code) && !uniqueCountries.has(country.name)) {
    uniqueCountries.set(country.name, country);
  }
}

const countries = [...uniqueCountries.values()].sort((a, b) => a.name.localeCompare(b.name, "nl"));
await writeFile(
  new URL("../backend/src/config/world-countries.json", import.meta.url),
  `${JSON.stringify(countries, null, 2)}\n`,
);
console.log(`Generated ${countries.length} country and territory records.`);
