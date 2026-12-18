// Landen en vestigingen uit de database.
// Volgt de routes die Alex heeft ontworpen (backend/public/index.php):
//   GET/POST /countries         { country_id, name, code }   (code = 2 letters, bijv. "NL")
//   DELETE   /countries/{id}    (kan niet zolang er vestigingen in dat land zijn: 409)
//   GET/POST /locations         { location_id, name, country_id }
//   DELETE   /locations/{id}
// In de front-end: land = { id, code, name }, vestiging = { id, name, country }
// (country = de naam van het land, zoals overal in het portaal).
import { sendJson } from "./employeeService.js";
import { findCountryCode } from "../utils/worldCountries.js";

const API_URL = "/api";

// GET met een fout die de HTTP-status meekrijgt (zie isMissingRoute).
async function getJson(path) {
  const response = await fetch(`${API_URL}${path}`);
  if (!response.ok) {
    const error = new Error("De landen en vestigingen konden niet worden opgehaald.");
    error.status = response.status;
    throw error;
  }
  return response.json();
}

// DELETE: de backend antwoordt met 204 (geen inhoud), dus geen JSON lezen.
async function remove(path) {
  const response = await fetch(`${API_URL}${path}`, { method: "DELETE" });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    const error = new Error(data.error || "Verwijderen is niet gelukt.");
    error.status = response.status;
    throw error;
  }
}

const countryFromDatabase = (row) => ({
  id: String(row.country_id),
  code: String(row.code || findCountryCode(row.name) || "").toLowerCase(),
  name: row.name,
});

// Landen en vestigingen tegelijk. Een vestiging krijgt de naam van haar land.
export async function getCountriesAndLocations() {
  const [countries, locations] = await Promise.all([getJson("/countries"), getJson("/locations")]);
  const nameById = new Map(countries.map((row) => [String(row.country_id), row.name]));
  return {
    countries: countries.map(countryFromDatabase),
    locations: locations.map((row) => ({
      id: String(row.location_id),
      name: row.name,
      country: nameById.get(String(row.country_id)) ?? "",
    })),
  };
}

// Een land opzoeken op naam, of aanmaken als het er nog niet is.
// De database wil een landcode van 2 letters (bijv. "ES").
export async function ensureCountry({ name, code }) {
  const countries = await getJson("/countries");
  const found = countries.find((row) => row.name.toLowerCase() === name.toLowerCase());
  if (found) return countryFromDatabase(found);
  if (!/^[a-z]{2}$/i.test(code ?? "")) {
    throw new Error(`"${name}" heeft geen landcode van 2 letters, dus de database kan het niet opslaan.`);
  }
  return countryFromDatabase(await sendJson("POST", `${API_URL}/countries`, { name, code: code.toUpperCase() }));
}

export async function deleteCountry(countryId) {
  await remove(`/countries/${countryId}`);
}

// Een vestiging opzoeken (zelfde naam in hetzelfde land), of aanmaken.
export async function ensureLocation({ name, countryId }) {
  const locations = await getJson("/locations");
  const found = locations.find(
    (row) => String(row.country_id) === String(countryId) && row.name.toLowerCase() === name.toLowerCase()
  );
  const row = found ?? await sendJson("POST", `${API_URL}/locations`, { name, country_id: Number(countryId) });
  return { id: String(row.location_id), name: row.name };
}

export async function deleteLocation(locationId) {
  await remove(`/locations/${locationId}`);
}
