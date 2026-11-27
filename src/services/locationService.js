// Landen en vestigingen uit de database.
// Zelfde vorm als src/data/countries.js en locations.js:
// land = { code, name }, vestiging = { id, name, country }.
import { sendJson } from "./employeeService.js";

const API_URL = "/api";

// GET: landen en vestigingen tegelijk.
export async function getCountriesAndLocations() {
  const [countriesResponse, locationsResponse] = await Promise.all([
    fetch(`${API_URL}/countries`),
    fetch(`${API_URL}/locations`),
  ]);
  if (!countriesResponse.ok || !locationsResponse.ok) {
    const error = new Error("De landen en vestigingen konden niet worden opgehaald.");
    error.status = countriesResponse.ok ? locationsResponse.status : countriesResponse.status;
    throw error;
  }
  const countries = await countriesResponse.json();
  const locations = await locationsResponse.json();
  return {
    countries: countries.map((row) => ({ code: row.code ?? "", name: row.name })),
    locations: locations.map((row) => ({ id: row.id, name: row.name, country: row.country })),
  };
}

export async function createCountry(country) {
  await sendJson("POST", `${API_URL}/countries`, { code: country.code, name: country.name });
}

// encodeURIComponent: "België" of "Verenigd Koninkrijk" veilig in een adres zetten.
export async function deleteCountry(name) {
  await sendJson("DELETE", `${API_URL}/countries/${encodeURIComponent(name)}`);
}

export async function createLocation(location) {
  await sendJson("POST", `${API_URL}/locations`, location);
}

export async function deleteLocation(id) {
  await sendJson("DELETE", `${API_URL}/locations/${encodeURIComponent(id)}`);
}
