import EmployeeRolePicker from "../molecules/EmployeeRolePicker";

export default function EmployeeRoles({ roles, otherRoles, error, isAdding, onAdd, onRequestRemove }) {
  return (
    <section className="employee-detail-card" aria-labelledby="employee-roles-title">
      <h2 id="employee-roles-title">Rollen</h2>
      <EmployeeRolePicker
        selectedRoles={roles}
        availableRoles={otherRoles}
        onSelect={onAdd}
        onRemove={onRequestRemove}
        hint="De medewerker krijgt ook de standaardskills van de rol."
        isAdding={isAdding}
        linkToRoles
      />
      {error && <p className="form-error" role="alert">{error}</p>}
    </section>
  );
}
