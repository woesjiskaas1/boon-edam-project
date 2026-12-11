import { useMemo, useState } from "react";
import { Link } from "react-router";
import Button from "../components/atoms/Button";
import Input from "../components/atoms/Input";
import Select from "../components/atoms/Select";
import Pagination from "../components/molecules/Pagination";
import DashboardStats from "../components/organisms/DashboardStats";
import EmployeesTable from "../components/organisms/EmployeesTable";
import { filterEmployees, getEmployeeDirectoryStats, hasEmployeeRole } from "../utils/employeeDirectory";
import "../styles/employees.css";

const ITEMS_PER_PAGE = 50;
const directoryOrder = new Intl.Collator("nl", { sensitivity: "base", numeric: true });
const sortFields = [
  { value: "name", label: "Naam" },
  { value: "role", label: "Rol" },
  { value: "location", label: "Vestiging" },
];

function Employees({ employees, jobRoles, status, withoutRole = false, onAddEmployee, onImportEmployees, onSelectEmployee }) {
  const [currentPage, setCurrentPage] = useState(1);
  const [query, setQuery] = useState("");
  const [roleId, setRoleId] = useState("");
  const [location, setLocation] = useState("");
  const [sort, setSort] = useState("name:ascending");

  const rolesById = useMemo(() => new Map(jobRoles.map((role) => [String(role.id), role])), [jobRoles]);
  const directoryEmployees = useMemo(() => employees
    .filter((employee) => hasEmployeeRole(employee) !== withoutRole)
    .map((employee) => {
      const assignedRoles = (employee.roleIds ?? []).map((id) => rolesById.get(String(id)));
      if (assignedRoles.length === 0 || !assignedRoles.every(Boolean)) return { ...employee, assignedRoles: [] };
      return { ...employee, assignedRoles, role: assignedRoles.map((role) => role.name).join(", ") };
    }), [employees, rolesById, withoutRole]);

  const roles = jobRoles.toSorted((first, second) => directoryOrder.compare(first.name, second.name));
  const locations = [...new Set(directoryEmployees.map((employee) => employee.location).filter(Boolean))].sort(directoryOrder.compare);
  const [sortField, sortDirection] = sort.split(":");
  const isFiltering = Boolean(query.trim() || roleId || location);
  const matches = filterEmployees(directoryEmployees, query).filter((employee) =>
    (!roleId || employee.roleIds?.some((id) => String(id) === roleId)) &&
    (!location || employee.location === location)
  );
  const sortedEmployees = matches.toSorted((first, second) => {
    const order = directoryOrder.compare(first[sortField] ?? "", second[sortField] ?? "");
    return order * (sortDirection === "ascending" ? 1 : -1) || directoryOrder.compare(first.name, second.name);
  });

  const totalPages = Math.max(1, Math.ceil(matches.length / ITEMS_PER_PAGE));
  const page = Math.min(currentPage, totalPages);
  const startIndex = (page - 1) * ITEMS_PER_PAGE;
  const visibleEmployees = sortedEmployees.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  const lastEmployee = Math.min(startIndex + ITEMS_PER_PAGE, matches.length);
  const unassignedCount = employees.length - directoryEmployees.length;
  const stats = status === "ready" ? getEmployeeDirectoryStats(employees) : {};
  const emptyMessage = {
    loading: "Medewerkers laden…",
    error: "Het medewerkersoverzicht is niet beschikbaar.",
    ready: isFiltering ? "Geen medewerkers gevonden." : withoutRole
      ? "Iedere medewerker heeft een rol."
      : "Er zijn nog geen medewerkers met een rol.",
  }[status];

  const changeDirectoryView = (setter) => (event) => {
    setter(event.target.value);
    setCurrentPage(1);
  };

  const clearFilters = () => {
    setQuery("");
    setRoleId("");
    setLocation("");
    setCurrentPage(1);
  };

  return (
    <section className="employees-page" aria-labelledby="employees-title">
      <header className="employees-header">
        <div>
          {withoutRole && <Link className="dashboard-text-link employee-directory-back" to="/medewerkers">← Terug naar medewerkers</Link>}
          <h1 id="employees-title">{withoutRole ? "Medewerkers zonder rol" : "Medewerkers"}</h1>
          <p>{withoutRole ? "Open een medewerker om een rol toe te wijzen." : "Zoek medewerkers en bekijk hun gegevens en rollen."}</p>
        </div>

        {!withoutRole && (
          <div className="employees-header-actions">
            <Button variant="secondary" onClick={onImportEmployees}>Importeren</Button>
            <Button variant="primary" onClick={onAddEmployee}>+ Medewerker toevoegen</Button>
          </div>
        )}
      </header>

      {!withoutRole && (
        <div className="employee-directory-stats">
          <DashboardStats {...stats} />
          {unassignedCount > 0 && (
            <Link className="dashboard-text-link" to="/medewerkers/zonder-rol">
              Medewerkers zonder rol ({unassignedCount}) <span aria-hidden="true">→</span>
            </Link>
          )}
        </div>
      )}

      <div className="employee-directory-toolbar" role="group" aria-label="Zoeken, filteren en sorteren">
        <label className="employee-directory-search">
          Medewerker zoeken
          <Input
            type="search"
            value={query}
            placeholder={withoutRole ? "Naam, nummer, e-mail, land of vestiging" : "Naam, nummer, e-mail, rol, land of vestiging"}
            onChange={changeDirectoryView(setQuery)}
          />
        </label>
        {!withoutRole && (
          <label>
            Rol
            <Select value={roleId} onChange={changeDirectoryView(setRoleId)}>
              <option value="">Alle rollen</option>
              {roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
            </Select>
          </label>
        )}
        <label>
          Vestiging
          <Select value={location} onChange={changeDirectoryView(setLocation)}>
            <option value="">Alle vestigingen</option>
            {locations.map((name) => <option key={name} value={name}>{name}</option>)}
          </Select>
        </label>
        <label>
          Sorteren
          <Select value={sort} onChange={changeDirectoryView(setSort)}>
            {sortFields.filter(({ value }) => !withoutRole || value !== "role").map(({ value, label }) => (
              <optgroup key={value} label={label}>
                <option value={`${value}:ascending`}>{label} (Oplopend)</option>
                <option value={`${value}:descending`}>{label} (Aflopend)</option>
              </optgroup>
            ))}
          </Select>
        </label>
        {isFiltering && <Button variant="secondary" onClick={clearFilters}>Wis zoekopdracht en filters</Button>}
      </div>

      <EmployeesTable employees={visibleEmployees} emptyMessage={emptyMessage} withoutRole={withoutRole} onSelectEmployee={onSelectEmployee} />
      {status === "ready" && (
        <Pagination currentPage={page} totalPages={totalPages} onPageChange={setCurrentPage}>
          {matches.length === 0 ? "0 medewerkers" : `Medewerkers ${startIndex + 1}–${lastEmployee} van ${matches.length}`}
        </Pagination>
      )}
    </section>
  );
}

export default Employees;
