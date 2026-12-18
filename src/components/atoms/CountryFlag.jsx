import flags from "../../assets/flags.svg?no-inline";
import "../../styles/country.css";

export default function CountryFlag({ code }) {
  const normalizedCode = String(code ?? "").toLowerCase();
  return (
    <svg className="country-flag" viewBox="0 0 640 480" aria-hidden="true">
      <use href={`${flags}#${normalizedCode}`} />
    </svg>
  );
}
