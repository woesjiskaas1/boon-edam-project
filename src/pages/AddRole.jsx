import { useState } from "react";
import Button from "../components/atoms/Button";
import TagPicker from "../components/molecules/TagPicker";
import EscoSearch from "../components/organisms/EscoSearch";
import "../styles/add-employee.css";
import "../styles/tag-picker.css";
import "../styles/esco-search.css";

function AddRole({ skills, onSave, onCancel }) {
  // Is het ESCO-zoekpaneel open? Begint dicht.
  const [isEscoOpen, setIsEscoOpen] = useState(false);
  // Naam en omschrijving van de rol.
  const [formData, setFormData] = useState({ name: "", description: "" });
  // De gekozen skills. Elk item: { id, name }.
  // Een ESCO-skill die nog niet in de database staat, heeft ook "escoUri".
  const [selectedSkills, setSelectedSkills] = useState([]);
  // Het ESCO-beroep waar deze rol op is gebaseerd (alleen om te tonen).
  const [escoTitle, setEscoTitle] = useState("");
  const [escoOccupation, setEscoOccupation] = useState(null);
  const [saveError, setSaveError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  // Eén functie voor de tekstvelden, zoals bij Medewerker toevoegen.
  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((current) => ({
      ...current,
      [name]: value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const name = formData.name.trim();

    if (!name) {
      setSaveError("Vul een naam in voor de rol.");
      return;
    }

    setIsSaving(true);
    setSaveError("");
    try {
      await onSave({
        ...formData,
        name,
        skills: selectedSkills,
        escoUri: escoOccupation?.uri ?? null,
        escoCode: escoOccupation?.code ?? null,
        escoTitle: escoOccupation?.title ?? null,
      });
    } catch (error) {
      setSaveError(error.message);
    } finally {
      setIsSaving(false);
    }
  };

  // Een skill uit je eigen lijst kiezen (via de TagPicker).
  const handleSkillSelect = (skillId) => {
    const skill = skills.find((item) => item.id === skillId);

    if (skill) {
      setSelectedSkills((current) =>
        current.some((item) => item.id === skillId) ? current : [...current, skill]
      );
    }
  };

  // Een skill weghalen (het kruisje op een chip).
  const handleSkillRemove = (skillId) => {
    setSelectedSkills((current) => current.filter((skill) => skill.id !== skillId));
  };

  // Een beroep uit ESCO gekozen: vul naam, omschrijving en skills in.
  const handleEscoSelect = (occupation) => {
    setFormData({
      // ESCO schrijft met een kleine letter: maak de eerste letter groot.
      name: occupation.title.charAt(0).toUpperCase() + occupation.title.slice(1),
      description: occupation.description,
    });

    setSelectedSkills((current) => {
      // Namen die al gekozen zijn, in kleine letters, om dubbele te voorkomen.
      const chosenNames = current.map((skill) => skill.name.toLowerCase());

      const escoSkills = occupation.essentialSkills
        .filter((escoSkill) => !chosenNames.includes(escoSkill.name.toLowerCase()))
        .map((escoSkill) => {
          // Bestaat deze skill al in de database (zelfde naam)? Gebruik die.
          const existing = skills.find(
            (skill) => skill.name.toLowerCase() === escoSkill.name.toLowerCase()
          );

          if (existing) {
            return existing;
          }

          // Nog niet in de database: onthoud de ESCO-uri.
          // Bij opslaan (stap 4) maakt de backend er een skill van.
          return { id: escoSkill.uri, name: escoSkill.name, escoUri: escoSkill.uri };
        });

      return [...current, ...escoSkills];
    });

    setEscoTitle(occupation.title);
    setEscoOccupation(occupation);
    setIsEscoOpen(false);
  };

  return (
    <section className="add-employee-page">
      <div className="employees-header">
        <div>
          <h1>Rol toevoegen</h1>
          <p>Maak een rol zelf aan, of neem een beroep over uit ESCO.</p>
        </div>
        {!isEscoOpen && (
          <Button variant="secondary" onClick={() => setIsEscoOpen(true)}>
            Zoek in ESCO
          </Button>
        )}
      </div>

      {isEscoOpen && (
        <EscoSearch
          onSelect={handleEscoSelect}
          onClose={() => setIsEscoOpen(false)}
        />
      )}

      <form className="add-employee-form" onSubmit={handleSubmit} noValidate>
        {escoTitle && (
          <p className="esco-chosen">
            Gebaseerd op het ESCO-beroep <strong>{escoTitle}</strong>. Je kunt alles nog aanpassen.
          </p>
        )}

        <h2 className="form-section-title">Rol</h2>
        <div className="form-stack">
          <label className="form-field">
            Naam van de rol
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder="Bijv. Servicemonteur"
            />
          </label>

          <label className="form-field">
            Omschrijving (optioneel)
            <textarea
              name="description"
              value={formData.description}
              onChange={handleChange}
              rows={3}
            />
          </label>
        </div>

        <h2 className="form-section-title">Standaard skills</h2>
        <TagPicker
          label="Skills"
          hint="Iedereen die deze rol krijgt, krijgt deze skills standaard. Skills uit ESCO die nog niet bestaan, worden bij opslaan aangemaakt."
          placeholder="Zoek een skill..."
          selectedItems={selectedSkills}
          options={skills}
          onSelect={handleSkillSelect}
          onRemove={handleSkillRemove}
        />

        {saveError && (
          <p className="form-error form-save-error" role="alert">
            {saveError}
          </p>
        )}

        <div className="form-actions">
          <Button type="button" variant="secondary" onClick={onCancel}>
            Annuleren
          </Button>
          <Button type="submit" variant="primary" disabled={isSaving}>
            {isSaving ? "Bezig met opslaan..." : "Rol opslaan"}
          </Button>
        </div>
      </form>
    </section>
  );
}

export default AddRole;