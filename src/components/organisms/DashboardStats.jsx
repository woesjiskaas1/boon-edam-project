import { Link } from "react-router";

export default function DashboardStats({ employeeCount, roleCount, countryCount, withLinks = false }) {
  const stats = [
    { to: "/medewerkers", icon: "♙", label: "Medewerkers met rol", value: employeeCount },
    { to: "/rollen", icon: "▤", label: "Rollen in gebruik", value: roleCount },
    { to: "/instellingen/landen-en-vestigingen", icon: "◎", label: "Landen", value: countryCount },
  ];

  return (
    <div className="dashboard-stats" aria-label="Teamstatistieken">
      {stats.map(({ to, icon, label, value }) => {
        const content = (
          <>
            <span className="dashboard-stat-icon" aria-hidden="true">{icon}</span>
            <div>
              <p className="dashboard-stat-label">{label}</p>
              <p className="dashboard-stat-value">{value ?? "—"}</p>
            </div>
            {withLinks && <span className="dashboard-stat-arrow" aria-hidden="true">→</span>}
          </>
        );
        return withLinks
          ? <Link className="dashboard-stat dashboard-stat-link" to={to} key={label} aria-label={`${label} openen`}>{content}</Link>
          : <article className="dashboard-stat" key={label}>{content}</article>;
      })}
    </div>
  );
}
