// Voorbeeldcertificaten met koppelingen naar de fictieve medewerkers uit de demo.
const firstAid = {
  name: "eerste hulp bieden",
  uri: "http://data.europa.eu/esco/skill/1d21f6ad-340f-45da-a0a3-4e83867f47a6",
};

const certificates = [
  {
    id: "vca-basis",
    name: "VCA Basis",
    category: "Veiligheid",
    employeeIds: ["EMP001", "EMP002", "EMP003", "EMP004", "EMP006"],
  },
  {
    id: "vca-vol",
    name: "VOL-VCA",
    category: "Veiligheid",
    employeeIds: ["EMP005", "EMP007"],
  },
  {
    id: "bhv",
    name: "BHV",
    category: "Veiligheid",
    employeeIds: ["EMP001", "EMP005", "EMP007"],
    escoSkills: [
      firstAid,
      { name: "brandblussers gebruiken", uri: "http://data.europa.eu/esco/skill/fb1203d0-7a3e-44f9-bed0-a3652bfbc6f8" },
    ],
  },
  {
    id: "ehbo",
    name: "EHBO",
    category: "Veiligheid",
    employeeIds: ["EMP003", "EMP005"],
    escoSkills: [firstAid],
  },
  {
    id: "veilig-werken-op-hoogte",
    name: "Veilig werken op hoogte",
    category: "Veiligheid",
    employeeIds: ["EMP002", "EMP004"],
  },
  {
    id: "nen-3140",
    name: "NEN 3140 VOP",
    category: "Techniek",
    employeeIds: ["EMP002", "EMP003", "EMP004"],
  },
  {
    id: "heftruck",
    name: "Heftruckcertificaat",
    category: "Techniek",
    employeeIds: ["EMP006"],
    escoSkills: [
      { name: "heftrucks bedienen", uri: "http://data.europa.eu/esco/skill/28cb374e-6261-4133-8371-f9a5470145da" },
      { name: "controles van vorkheftrucks uitvoeren", uri: "http://data.europa.eu/esco/skill/3c84f7d9-7a3e-4343-814f-31de0aa61651" },
    ],
  },
  {
    id: "onderhoud-automatische-deuren",
    name: "Onderhoud van automatische deuren",
    category: "Techniek",
    employeeIds: ["EMP002", "EMP003", "EMP004", "EMP006"],
  },
  {
    id: "storingsdiagnose-automatische-deuren",
    name: "Storingsdiagnose bij automatische deuren",
    category: "Techniek",
    employeeIds: [],
  },
  {
    id: "prince2",
    name: "PRINCE2 Foundation",
    category: "Organisatie",
    employeeIds: ["EMP005"],
    escoSkills: [
      { name: "Prince2-projectbeheer", uri: "http://data.europa.eu/esco/skill/7106b5df-e017-4c28-8c40-98814db5b775" },
    ],
  },
  {
    id: "werkplekinstructie",
    name: "Werkplekinstructie",
    category: "Organisatie",
    employeeIds: ["EMP001", "EMP002", "EMP003", "EMP004", "EMP006"],
  },
];

export const certificateCategories = ["Organisatie", "Techniek", "Veiligheid"];
export const certificateKinds = { certificate: "Certificaat", diploma: "Diploma", qualification: "Kwalificatie" };

export default certificates;
