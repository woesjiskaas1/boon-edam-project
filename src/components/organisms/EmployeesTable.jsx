import { Link } from "react-router";
import Button from "../atoms/Button";
import CountryLabel from "../molecules/CountryLabel";
import RoleDescription from "../molecules/RoleDescription";

export default function EmployeesTable({ employees, emptyMessage, withoutRole, onSelectEmployee }) {
  return (
    <div className="employees-table-container">
      <table className="employees-table">
        <thead>
          <tr>
            <th scope="col">Naam</th>
            <th scope="col">Medewerkersnummer</th>
            {!withoutRole && <th scope="col">Rol</th>}
            <th scope="col">Land</th>
            <th scope="col">Vestiging</th>
          </tr>
        </thead>

        <tbody>
          {employees.map((employee) => (
            <tr key={employee.id}>
              <td>
                <Button
                  type="button"
                  className="employee-name-button"
                  onClick={() => onSelectEmployee(employee.id)}
                  aria-label={`Bekijk medewerker ${employee.name}`}
                >
                  {employee.name}
                </Button>
                {employee.email && <span className="employee-directory-email">{employee.email}</span>}
              </td>
              <td>{employee.id}</td>
              {!withoutRole && (
                <td>
                  {employee.assignedRoles.length > 0 ? (
                    <ul className="employee-directory-roles">
                      {employee.assignedRoles.map((role) => (
                        <li key={role.id}>
                          <Link className="employee-role" to={`/rollen/${role.id}`}>{role.name}</Link>
                          <RoleDescription role={role} />
                        </li>
                      ))}
                    </ul>
                  ) : employee.role || "—"}
                </td>
              )}
              <td><CountryLabel country={employee.country} /></td>
              <td>{employee.location || "—"}</td>
            </tr>
          ))}

          {employees.length === 0 && (
            <tr>
              <td colSpan={withoutRole ? 4 : 5}>
                <span role="status">{emptyMessage}</span>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>

  );
}
