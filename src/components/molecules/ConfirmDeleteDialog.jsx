import { useEffect, useId, useRef, useState } from "react";
import Button from "../atoms/Button";

export default function ConfirmDeleteDialog({ title, description, onConfirm, onClose }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const descriptionId = useId();
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!dialogRef.current.open) dialogRef.current.showModal();
  }, []);

  const handleConfirm = async () => {
    setIsDeleting(true);
    setError("");
    try {
      await onConfirm();
      dialogRef.current?.close();
    } catch (failure) {
      setError(failure.message);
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
      onCancel={(event) => { if (isDeleting) event.preventDefault(); }}
    >
      <h2 id={titleId}>{title}</h2>
      <p id={descriptionId} className="skills-dialog-description">
        {description}
      </p>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="skills-dialog-actions">
        <Button variant="secondary" disabled={isDeleting} onClick={() => dialogRef.current.close()}>
          Annuleren
        </Button>
        <Button variant="primary" className="skills-confirm-delete" disabled={isDeleting} onClick={handleConfirm}>
          {isDeleting ? "Verwijderen…" : "Ja, verwijderen"}
        </Button>
      </div>
    </dialog>
  );
}
