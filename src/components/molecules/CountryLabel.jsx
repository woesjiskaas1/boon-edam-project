import CountryFlag from "../atoms/CountryFlag";
import countries from "../../data/countries";
import { findCountryCode } from "../../utils/worldCountries";

function CountryLabel({ country }) {
  const selectedCountry = countries.find((item) => item.name.toLocaleLowerCase() === country?.toLocaleLowerCase());
  const flagCode = selectedCountry?.code ?? findCountryCode(country).toLowerCase();

  return (
    <span className="country-label">
      {flagCode && <CountryFlag code={flagCode} />}
      <span className="country-label-name">{country || "Niet ingevuld"}</span>
    </span>
  );
}

export default CountryLabel;
