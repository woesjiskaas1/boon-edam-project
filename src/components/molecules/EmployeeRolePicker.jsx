import { Link } from "react-router";
import Button from "../atoms/Button";
import RoleDescription from "./RoleDescription";
import TagPicker from "./TagPicker";
import "../../styles/employee.css";
import "../../styles/tag-picker.css";

export default function EmployeeRolePicker({
  selectedRoles,
  availableRoles,
  onSelect,
  onRemove,
  hint,
  error,
  isAdding = false,
  linkToRoles = false,
}) {
  const sortedRoles = availableRoles.toSorted((first, second) => first.name.localeCompare(second.name, "nl"));

  return (
    <div className="employee-role-picker">
      {selectedRoles.length > 0 && (
        <ul className="employee-role-list" aria-label={linkToRoles ? "Gekoppelde rollen" : "Gekozen rollen"}>
          {selectedRoles.map((role) => (
            <li key={role.id}>
              <div className="employee-role-content">
                {linkToRoles ? (
                  <Link className="employee-role-name" to={`/rollen/${role.id}`}>{role.name}</Link>
                ) : <strong className="employee-role-name">{role.name}</strong>}
                <RoleDescription role={role} />
              </div>
              <Button
                className="employee-role-remove"
                onClick={() => onRemove(role)}
                aria-label={`Rol ${role.name} weghalen`}
                disabled={isAdding}
              >
                ×
              </Button>
            </li>
          ))}
        </ul>
      )}

      {sortedRoles.length > 0 ? (
        <TagPicker
          label="Rol toevoegen"
          hint={hint}
          placeholder="Zoek een rol..."
          options={sortedRoles}
          onSelect={onSelect}
          getSearchText={(role) => `${role.name} ${role.escoTitle ?? ""}`}
          renderOption={(role) => <><strong>{role.name}</strong><RoleDescription role={role} /></>}
          error={error}
          isBusy={isAdding}
        />
      ) : selectedRoles.length === 0 ? (
        <p className="employee-empty-skills">
          Maak eerst een <Link to="/rollen/nieuw">organisatierol</Link> aan.
        </p>
      ) : (
        <p className="employee-empty-skills">
          {linkToRoles ? "Alle organisatierollen zijn al gekoppeld." : "Alle organisatierollen zijn geselecteerd."}
        </p>
      )}
      {sortedRoles.length === 0 && error && <p className="form-error" role="alert">{error}</p>}
      {isAdding && <p className="employee-empty-skills" role="status">Rol koppelen…</p>}
    </div>
  );
}
