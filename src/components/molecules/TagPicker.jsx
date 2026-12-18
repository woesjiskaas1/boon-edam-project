import { useId, useRef, useState } from "react";
import Button from "../atoms/Button";
import Input from "../atoms/Input";

// Een zoekveld met "chips": de gekozen items staan als chip in het veld,
// en onder het veld staat een lijst met items die je nog kunt kiezen.
function TagPicker({
  label,
  hint,
  placeholder,
  selectedItems = [],
  options,
  onSelect,
  onRemove,
  error,
  getSearchText = (item) => item.name,
  renderOption = (item) => item.name,
  isBusy = false,
}) {
  const [query, setQuery] = useState("");
  const fieldId = useId();
  const inputRef = useRef(null);
  const descriptionIds = [hint && `${fieldId}-hint`, error && `${fieldId}-error`].filter(Boolean).join(" ");
  const selectedIds = new Set(selectedItems.map((item) => item.id));

  // Alleen wat nog niet gekozen is en past bij wat je typt.
  // Hoofdletters maken niet uit: "hr" vindt ook "HR Manager".
  const search = query.trim().toLowerCase();
  const available = options.filter(
    (item) => !selectedIds.has(item.id) && getSearchText(item).toLowerCase().includes(search)
  );

  const choose = (id) => {
    if (isBusy) return;
    onSelect?.(id);
    setQuery("");
    inputRef.current?.focus();
  };

  // Enter = de eerste keuze uit de lijst nemen.
  // Backspace in een leeg veld = de laatste chip weghalen.
  const handleKeyDown = (event) => {
    if (event.key === "Enter") {
      event.preventDefault(); // anders wordt het formulier verstuurd
      if (available.length > 0) choose(available[0].id);
    } else if (event.key === "Backspace" && query === "" && selectedItems.length > 0) {
      onRemove?.(selectedItems[selectedItems.length - 1].id);
    }
  };

  return (
    <div className="tag-picker-field">
      <label className="tag-picker-label" htmlFor={fieldId}>{label}</label>
      {hint && <p id={`${fieldId}-hint`} className="tag-picker-hint">{hint}</p>}

      <div className="tag-picker">
        <ul className="tag-picker-chips">
          {selectedItems.map((item) => (
            <li key={item.id} className="tag-picker-chip">
              {item.name}
              <Button
                className="tag-picker-chip-remove"
                aria-label={`${item.name} verwijderen`}
                onClick={() => onRemove?.(item.id)}
              >
                ×
              </Button>
            </li>
          ))}
        </ul>

        <Input
          id={fieldId}
          ref={inputRef}
          type="text"
          className="tag-picker-input"
          placeholder={placeholder}
          aria-describedby={descriptionIds || undefined}
          aria-invalid={error ? true : undefined}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={handleKeyDown}
        />

        {(available.length > 0 || search !== "") && (
          <ul className="tag-picker-menu">
            {available.map((item) => (
              <li key={item.id}>
                <Button className="tag-picker-option" onClick={() => choose(item.id)} disabled={isBusy}>
                  {renderOption(item)}
                </Button>
              </li>
            ))}
            {available.length === 0 && (
              <li className="tag-picker-empty">Niets gevonden voor "{query.trim()}"</li>
            )}
          </ul>
        )}
      </div>

      {error && <span id={`${fieldId}-error`} className="form-error">{error}</span>}
    </div>
  );
}

export default TagPicker;
