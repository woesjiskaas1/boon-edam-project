import { Link } from "react-router";

export default function DashboardStats({ employeeCount, roleCount, countryCount, withLinks = false }) {
  const stats = [
    { icon: "♙", label: "Medewerkers met rol", value: employeeCount, to: "/medewerkers" },
    { icon: "▤", label: "Rollen in gebruik", value: roleCount, to: "/rollen" },
    { icon: "◎", label: "Landen", value: countryCount },
  ];

  return (
    <div className="dashboard-stats" aria-label="Teamstatistieken">
      {stats.map(({ icon, label, value, to }) => {
        const href = withLinks ? to : undefined;
        const Tile = href ? Link : "article";

        return (
          <Tile className={`dashboard-stat${href ? " dashboard-stat-link" : ""}`} to={href} key={label}>
            <span className="dashboard-stat-icon" aria-hidden="true">{icon}</span>
            <div>
              <p className="dashboard-stat-label">{label}</p>
              <p className="dashboard-stat-value">{value ?? "—"}</p>
            </div>
            {href && <span className="dashboard-stat-arrow" aria-hidden="true">→</span>}
          </Tile>
        );
      })}
    </div>
  );
}
