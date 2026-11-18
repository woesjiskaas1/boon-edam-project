import { useEffect, useId, useRef, useState } from "react";
import Button from "../atoms/Button";

export default function SkillDeleteDialog({ skill, onConfirm, onClose }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const descriptionId = useId();
  const [error, setError] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!dialogRef.current.open) dialogRef.current.showModal();
  }, []);

  const handleConfirm = async () => {
    setIsDeleting(true);
    setError("");
    try {
      await onConfirm(skill);
      dialogRef.current.close();
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="skills-dialog skills-delete-dialog"
      role="alertdialog"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onClose={onClose}
    >
      <h2 id={titleId}>Skill verwijderen?</h2>
      <p id={descriptionId} className="skills-dialog-description">
        Weet je zeker dat je de skill “{skill.name}” wilt verwijderen?
        {" "}De skill wordt ook verwijderd bij gekoppelde medewerkers.
      </p>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="skills-dialog-actions">
        <Button variant="secondary" onClick={() => dialogRef.current.close()} disabled={isDeleting}>
          Annuleren
        </Button>
        <Button variant="primary" className="skills-confirm-delete" onClick={handleConfirm} disabled={isDeleting}>
          {isDeleting ? "Bezig met verwijderen..." : "Ja, verwijderen"}
        </Button>
      </div>
    </dialog>
  );
}
