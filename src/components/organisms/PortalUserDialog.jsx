import { useEffect, useId, useRef, useState } from "react";
import Button from "../atoms/Button";
import Select from "../atoms/Select";
import FormField from "../molecules/FormField";
import "../../styles/skills.css";

export default function PortalUserDialog({ user, roles, onSave, onClose }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [accessRoleId, setAccessRoleId] = useState(user?.accessRoleId ?? "");
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!dialogRef.current.open) dialogRef.current.showModal();
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSaving) return;

    setError("");
    setIsSaving(true);
    try {
      await onSave(user ? { name, email, accessRoleId } : { email, accessRoleId });
      dialogRef.current?.close();
    } catch (failure) {
      setError(failure.message || "Opslaan is mislukt.");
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
      <h2 id={titleId}>{user ? "Portaalgebruiker wijzigen" : "Gebruiker uitnodigen"}</h2>
      <form className="skills-form" onSubmit={handleSubmit} aria-busy={isSaving} noValidate>
        {!user && (
          <p className="skills-dialog-description">
            Dit tabblad bewaart de uitnodiging. Gebruik dit e-mailadres bij Registreren op het inlogscherm.
          </p>
        )}
        {user && (
          <FormField
            label="Naam"
            name="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="off"
            required
            disabled={isSaving}
          />
        )}
        <FormField
          label="E-mailadres"
          name="email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="off"
          required
          disabled={isSaving}
        />
        <FormField
          control={Select}
          label="Toegangsrol"
          name="accessRoleId"
          value={accessRoleId}
          onChange={(event) => setAccessRoleId(event.target.value)}
          required
          disabled={isSaving}
        >
          <option value="" disabled>Kies een toegangsrol</option>
          {roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
        </FormField>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="skills-dialog-actions">
          <Button variant="secondary" disabled={isSaving} onClick={() => dialogRef.current.close()}>
            Annuleren
          </Button>
          <Button type="submit" variant="primary" disabled={isSaving}>
            {user ? "Opslaan" : "Uitnodiging toevoegen"}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
