import { useEffect, useId, useRef, useState } from "react";
import Button from "../atoms/Button";
import Select from "../atoms/Select";
import FormField from "../molecules/FormField";
import { certificateKinds } from "../../data/certificates";
import "../../styles/certificate-skill-links.css";
import "../../styles/esco-search.css";

export default function CertificateFormDialog({
  certificate,
  certificates,
  categories,
  skills = [],
  defaultCategory = "",
  onSave,
  onDelete,
  onClose,
}) {
  const dialogRef = useRef(null);
  const nameRef = useRef(null);
  const searchRef = useRef(null);
  const titleId = useId();
  const categoriesId = useId();
  const [name, setName] = useState(certificate?.name || "");
  const [category, setCategory] = useState(certificate ? certificate.category || "" : defaultCategory);
  const [kind, setKind] = useState(certificate?.kind ?? "certificate");
  const [error, setError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [skillQuery, setSkillQuery] = useState("");
  const [skillIds, setSkillIds] = useState(() => [...new Set((certificate?.linkedSkills ?? []).map(({ id }) => String(id)))]);
  const availableSkills = new Map(skills.map((skill) => [String(skill.id), skill]));
  const originalSkills = new Map((certificate?.linkedSkills ?? []).map((skill) => [String(skill.id), skill]));
  const selectedIds = new Set(skillIds);
  const query = skillQuery.trim().toLocaleLowerCase("nl");
  const skillOptions = skills.filter((skill) => !selectedIds.has(String(skill.id)) &&
    [skill.name, skill.escoTitle].some((value) => value?.toLocaleLowerCase("nl").includes(query))
  ).sort((first, second) => first.name.localeCompare(second.name, "nl"));

  useEffect(() => {
    if (!dialogRef.current.open) dialogRef.current.showModal();
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSaving) return;
    const trimmedName = name.trim();
    const duplicate = certificates.some((item) =>
      item.id !== certificate?.id &&
      item.name.trim().toLocaleLowerCase("nl") === trimmedName.toLocaleLowerCase("nl")
    );

    if (!trimmedName || duplicate) {
      setError(!trimmedName ? "Vul een naam in." : "Dit certificaat bestaat al.");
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
        ...certificate,
        id: certificate?.id,
        name: trimmedName,
        category: existingCategory || trimmedCategory,
        kind,
        skillIds,
      });
      dialogRef.current?.close();
    } catch (failure) {
      setSaveError(failure.message || "Het certificaattype kon niet worden opgeslagen.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="skills-dialog certificate-type-form-dialog"
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(event) => { if (isSaving) event.preventDefault(); }}
    >
      <h2 id={titleId}>{certificate ? "Certificaattype bewerken" : "Certificaattype toevoegen"}</h2>
      <form className="skills-form" onSubmit={handleSubmit} aria-busy={isSaving} noValidate>
        <FormField
          ref={nameRef}
          label="Naam certificaat"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            setError("");
          }}
          required
          maxLength={255}
          disabled={isSaving}
          error={error}
        />
        <FormField
          control={Select}
          label="Soort"
          value={kind}
          onChange={(event) => setKind(event.target.value)}
          disabled={isSaving}
        >
          {Object.entries(certificateKinds).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </FormField>
        <FormField
          label="Categorie (optioneel)"
          list={categoriesId}
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          maxLength={255}
          disabled={isSaving}
        />
        <datalist id={categoriesId}>
          {categories.map((item) => <option key={item} value={item} />)}
        </datalist>
        <fieldset className="certificate-link-field" disabled={isSaving}>
          <legend>Gekoppelde vaardigheden / skills</legend>
          {skillIds.length > 0 && (
            <ul className="certificate-skill-list" aria-label="Gekoppelde vaardigheden / skills">
              {skillIds.map((id) => {
                const skill = availableSkills.get(id) ?? originalSkills.get(id);
                const label = skill?.name ?? `Vaardigheid ${id}`;
                return (
                  <li className="certificate-skill-chip" key={id}>
                    <span>{label}{!availableSkills.has(id) && <small className="certificate-link-hint"> · Niet beschikbaar voor nieuwe koppelingen</small>}</span>
                    {skill?.escoUri && <span className="esco-tag">ESCO</span>}
                    <Button
                      className="certificate-skill-remove"
                      aria-label={`${label} ontkoppelen`}
                      onClick={() => {
                        setSkillIds((current) => current.filter((skillId) => skillId !== id));
                        (searchRef.current ?? nameRef.current)?.focus();
                      }}
                    >
                      <span aria-hidden="true">×</span>
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
          {skills.length > 0 ? (
            <>
              <FormField
                ref={searchRef}
                type="search"
                label="Bestaande skills zoeken"
                value={skillQuery}
                onChange={(event) => setSkillQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.nativeEvent.isComposing) event.preventDefault();
                }}
              />
              {skillOptions.length > 0 ? (
                <ul className="certificate-link-options" aria-label="Beschikbare vaardigheden">
                  {skillOptions.map((skill) => (
                    <li key={skill.id}>
                      <Button
                        className="certificate-link-option"
                        onClick={() => {
                          setSkillIds((current) => [...new Set([...current, String(skill.id)])]);
                          searchRef.current?.focus();
                        }}
                        aria-label={`${skill.name} koppelen${skill.escoUri ? " (ESCO)" : ""}`}
                      >
                        <span>{skill.name}</span>
                        <span className={skill.escoUri ? "esco-tag" : "own-tag"}>{skill.escoUri ? "ESCO" : "Eigen"}</span>
                        <span aria-hidden="true">+</span>
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : <p className="certificate-link-hint" role="status">Geen beschikbare skills gevonden.</p>}
            </>
          ) : <p className="certificate-link-hint">Er zijn geen skills beschikbaar om te koppelen.</p>}
        </fieldset>
        {saveError && <p className="form-error certificate-link-error" role="alert">{saveError}</p>}
        <div className="skills-dialog-footer">
          {certificate && (
            <Button className="skill-delete-button" onClick={() => onDelete(certificate)} aria-label={`${certificate.name} verwijderen`} disabled={isSaving}>
              Verwijderen
            </Button>
          )}
          <div className="skills-dialog-actions">
            <Button variant="secondary" onClick={() => dialogRef.current.close()} disabled={isSaving}>Annuleren</Button>
            <Button type="submit" variant="primary" disabled={isSaving}>{isSaving ? "Opslaan…" : "Opslaan"}</Button>
          </div>
        </div>
      </form>
    </dialog>
  );
}
