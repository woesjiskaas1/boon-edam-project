import { useEffect, useId, useRef, useState } from "react";
import Button from "../atoms/Button";
import EscoAutocomplete from "../molecules/EscoAutocomplete";
import "../../styles/certificate-skill-links.css";

export default function SkillFormDialog({
  skill,
  skills,
  categories,
  defaultCategory = "",
  onSave,
  onDelete,
  onClose,
}) {
  const dialogRef = useRef(null);
  const nameRef = useRef(null);
  const titleId = useId();
  const [name, setName] = useState(skill?.name || "");
  const [escoSkill, setEscoSkill] = useState(skill?.escoUri ? { name: skill.escoTitle || skill.name, uri: skill.escoUri } : null);
  const [category, setCategory] = useState(skill ? (skill.category || "") : defaultCategory);
  const [escoCategory, setEscoCategory] = useState(skill?.escoCategoryUri
    ? { name: skill.category, uri: skill.escoCategoryUri, code: skill.escoCategoryCode }
    : null);
  const [error, setError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!dialogRef.current.open) dialogRef.current.showModal();
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSaving) return;
    const trimmedName = name.trim();
    const duplicate = skills.some((item) =>
      item.id !== skill?.id &&
      (item.name.trim().toLocaleLowerCase("nl") === trimmedName.toLocaleLowerCase("nl") ||
        (escoSkill && item.escoUri === escoSkill.uri))
    );

    if (!trimmedName || duplicate) {
      setError(!trimmedName ? "Vul een naam in." : "Deze vaardigheid bestaat al.");
      nameRef.current.focus();
      return;
    }

    const trimmedCategory = category.trim();
    const existingCategory = categories.find((item) =>
      item.toLocaleLowerCase("nl") === trimmedCategory.toLocaleLowerCase("nl")
    );

    setSaveError("");
    setIsSaving(true);
    try {
      await onSave({
        ...skill, id: skill?.id, name: trimmedName,
        category: escoCategory ? escoCategory.name : existingCategory || trimmedCategory,
        escoUri: escoSkill?.uri || null,
        escoTitle: escoSkill?.name || null,
        escoCategoryUri: escoCategory?.uri || null,
        escoCategoryCode: escoCategory?.code || null,
      });
      dialogRef.current?.close();
    } catch (failure) {
      setSaveError(failure.message || "De vaardigheid kon niet worden opgeslagen.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="skills-dialog"
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(event) => { if (isSaving) event.preventDefault(); }}
    >
      <h2 id={titleId}>{skill ? "Skill bewerken" : "Skill toevoegen"}</h2>
      <form className="skills-form" onSubmit={handleSubmit} aria-busy={isSaving} noValidate>
        <fieldset className="skill-form-fields" disabled={isSaving} aria-label="Gegevens vaardigheid">
          <EscoAutocomplete
            ref={nameRef}
            value={name}
            selectedItem={escoSkill}
            onChange={(value) => {
              setName(value);
              setEscoSkill(null);
              setError("");
            }}
            onSelect={(selected) => {
              setName(selected.name);
              setEscoSkill(selected);
              setError("");
            }}
            error={error}
          />
          <EscoAutocomplete
            kind="category"
            value={category}
            selectedItem={escoCategory}
            existingOptions={categories}
            onChange={(value) => {
              setCategory(value);
              setEscoCategory(null);
            }}
            onSelect={(selected) => {
              setCategory(selected.name);
              setEscoCategory(selected.uri ? selected : null);
            }}
          />
        </fieldset>
        {saveError && <p className="form-error certificate-link-error" role="alert">{saveError}</p>}
        <div className="skills-dialog-footer">
          {skill && (
            <Button
              className="skill-delete-button"
              onClick={() => onDelete(skill)}
              aria-label={`${skill.name} verwijderen`}
              disabled={isSaving}
            >
              Verwijderen
            </Button>
          )}
          <div className="skills-dialog-actions">
            <Button variant="secondary" onClick={() => dialogRef.current.close()} disabled={isSaving}>
              Annuleren
            </Button>
            <Button type="submit" variant="primary" disabled={isSaving}>{isSaving ? "Opslaan…" : "Opslaan"}</Button>
          </div>
        </div>
      </form>
    </dialog>
  );
}
