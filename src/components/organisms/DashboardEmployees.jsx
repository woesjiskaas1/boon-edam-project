import { Link } from "react-router";

export default function DashboardEmployees({ employees, status }) {
  const emptyMessage = {
    loading: "Medewerkers laden…",
    error: "Het medewerkersoverzicht is niet beschikbaar.",
    ready: "Er zijn nog geen medewerkers met een rol.",
  }[status];

  return (
    <section className="dashboard-panel">
      <div className="dashboard-panel-heading">
        <div>
          <p className="dashboard-eyebrow">JOUW TEAM</p>
          <h2>Medewerkers in beeld</h2>
        </div>
        <Link className="dashboard-text-link" to="/medewerkers">
          Alle medewerkers <span aria-hidden="true">→</span>
        </Link>
      </div>

      {employees.length > 0 ? (
        <ul className="dashboard-employee-list">
          {employees.map((employee) => (
            <li key={employee.id}>
              <Link className="dashboard-employee" to={`/medewerkers/${employee.id}`}>
                <span className="dashboard-employee-avatar" aria-hidden="true">
                  {employee.name
                    .split(/\s+/)
                    .map((part) => part[0])
                    .slice(0, 2)
                    .join("")
                    .toUpperCase()}
                </span>
                <span className="dashboard-employee-details">
                  <strong>{employee.name}</strong>
                  <span>{employee.role || "Geen rol opgegeven"}</span>
                </span>
                <span className="dashboard-employee-arrow" aria-hidden="true">→</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="dashboard-empty-state">
          <p role="status">{emptyMessage}</p>
          {status === "ready" && (
            <Link className="dashboard-text-link" to="/medewerkers/toevoegen">
              Medewerker toevoegen <span aria-hidden="true">→</span>
            </Link>
          )}
        </div>
      )}
    </section>
  );
}
