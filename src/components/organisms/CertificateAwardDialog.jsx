import { useEffect, useId, useRef, useState } from "react";
import Button from "../atoms/Button";
import Select from "../atoms/Select";
import FormField from "../molecules/FormField";
import { certificateKinds } from "../../data/certificates";
import "../../styles/certificate-awards.css";

export default function CertificateAwardDialog({ award, employee, certificate, employees = [], certificates = [], onSave, onClose }) {
  const dialog = useRef(null);
  const saving = useRef(false);
  const titleId = useId();
  const employeeId = award?.employeeId ?? employee?.databaseId;
  const typeId = award?.certificateTypeId ?? certificate?.id;
  const [values, setValues] = useState({
    employeeId: employeeId == null ? "" : String(employeeId),
    certificateTypeId: typeId == null ? "" : String(typeId),
    certificateNumber: award?.certificateNumber ?? "",
    issuer: award?.issuer ?? "",
    issueDate: award?.issueDate ?? "",
    expiryDate: award?.expiryDate ?? "",
    expiryMode: award?.hasNoExpiry ? "none" : award?.expiryDate ? "date" : "unknown",
  });
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const employeeName = employee?.name ?? employees.find((item) => String(item.databaseId) === String(employeeId))?.name;
  const typeName = certificate?.name ?? certificates.find((item) => String(item.id) === String(typeId))?.name;

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal();
  }, []);

  const change = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setError("");
  };

  const save = async (event) => {
    event.preventDefault();
    if (saving.current) return;
    saving.current = true;
    setIsSaving(true);
    setError("");
    try {
      await onSave({
        id: award?.id,
        employeeId: values.employeeId,
        certificateTypeId: values.certificateTypeId,
        certificateNumber: values.certificateNumber.trim() || null,
        issuer: values.issuer.trim() || null,
        issueDate: values.issueDate || null,
        expiryDate: values.expiryMode === "date" ? values.expiryDate : null,
        hasNoExpiry: values.expiryMode === "none",
      });
      dialog.current?.close();
    } catch (failure) {
      setError(failure.message);
    } finally {
      saving.current = false;
      setIsSaving(false);
    }
  };

  return (
    <dialog
      ref={dialog}
      className="skills-dialog certificate-award-dialog"
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(event) => { if (saving.current) event.preventDefault(); }}
    >
      <h2 id={titleId}>{award ? "Registratie bewerken" : "Behaald certificaat registreren"}</h2>
      <form className="skills-form" onSubmit={save}>
        {employeeId != null ? <p><strong>Medewerker</strong> {employeeName || `Medewerker ${employeeId}`}</p> : (
          <FormField label="Medewerker" name="employeeId" control={Select} value={values.employeeId} onChange={change} required>
            <option value="">Kies een medewerker</option>
            {employees.filter((item) => item.databaseId != null).toSorted((a, b) => a.name.localeCompare(b.name, "nl"))
              .map((item) => <option key={item.databaseId} value={item.databaseId}>{item.name}{item.id ? ` (${item.id})` : ""}</option>)}
          </FormField>
        )}
        {typeId != null ? <p><strong>Certificaattype</strong> {typeName || `Type ${typeId}`}</p> : (
          <FormField label="Certificaattype" name="certificateTypeId" control={Select} value={values.certificateTypeId} onChange={change} required>
            <option value="">Kies een certificaat, diploma of kwalificatie</option>
            {certificates.toSorted((a, b) => a.name.localeCompare(b.name, "nl")).map((item) => (
              <option key={item.id} value={item.id}>{item.name} · {certificateKinds[item.kind] ?? certificateKinds.certificate}</option>
            ))}
          </FormField>
        )}
        <FormField label="Uitgiftedatum (indien bekend)" name="issueDate" type="date" value={values.issueDate} onChange={change} />
        <FormField label="Vervaldatum" name="expiryMode" control={Select} value={values.expiryMode} onChange={change}>
          <option value="unknown">Onbekend</option>
          <option value="date">Datum invoeren</option>
          <option value="none">Geen vervaldatum</option>
        </FormField>
        {values.expiryMode === "date" && (
          <FormField label="Bekende vervaldatum" name="expiryDate" type="date" value={values.expiryDate} min={values.issueDate || undefined} onChange={change} required />
        )}
        <FormField label="Opleider of uitgevende instantie (optioneel)" name="issuer" value={values.issuer} maxLength={255} onChange={change} />
        <FormField label="Certificaatnummer of referentie (optioneel)" name="certificateNumber" value={values.certificateNumber} maxLength={100} onChange={change} />
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="skills-dialog-actions">
          <Button variant="secondary" disabled={isSaving} onClick={() => dialog.current.close()}>Annuleren</Button>
          <Button variant="primary" type="submit" disabled={isSaving}>{isSaving ? "Opslaan…" : "Opslaan"}</Button>
        </div>
      </form>
    </dialog>
  );
}
