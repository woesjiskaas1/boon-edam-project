const CATEGORY_RULES = [
  { category: "Veiligheid", terms: ["veilig", "veiligheid", "ehbo", "vca", "risico", "bescherming", "ongeval", "brand", "hoogte", "arbo"] },
  { category: "Communicatie", terms: ["communicatie", "communiceren", "gesprek", "klant", "presenteren", "onderhandelen", "taal", "luisteren"] },
  { category: "Interne systemen", terms: ["software", "systeem", "computer", "database", "erp", "crm", "netwerk", "javascript", "programmeren"] },
  { category: "Organisatie", terms: ["planning", "project", "coördin", "organiseren", "personeel", "voorraad", "administratie", "management"] },
  { category: "Techniek", terms: ["techniek", "technisch", "monteren", "montage", "onderhoud", "reparatie", "installeren", "deur", "machine", "storings", "lassen", "elektr", "mechan", "hydraul", "productie", "fabricage", "cad"] },
];

// Geef nieuwe skills meteen een bruikbare categorie. De gebruiker kan deze
// suggestie altijd overschrijven; "Overig" voorkomt een lege categorie.
export function inferSkillCategory(name) {
  const normalized = String(name ?? "").toLocaleLowerCase("nl");
  return CATEGORY_RULES.find(({ terms }) => terms.some((term) => normalized.includes(term)))?.category || "Overig";
}

export default inferSkillCategory;
