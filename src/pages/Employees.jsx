import { useMemo, useState } from "react";
import { Link } from "react-router";
import Button from "../components/atoms/Button";
import FormField from "../components/molecules/FormField";
import Pagination from "../components/molecules/Pagination";
import EmployeesTable from "../components/organisms/EmployeesTable";

const ITEMS_PER_PAGE = 50;

function Employees({ employees, withoutRole = false, onAddEmployee, onImportEmployees, onSelectEmployee }) {
  const [currentPage, setCurrentPage] = useState(1);
  const [query, setQuery] = useState("");
  const directoryEmployees = useMemo(() => employees.filter((employee) => {
    const hasRole = Boolean(employee.roleIds?.length || employee.role?.trim());
    return withoutRole ? !hasRole : true;
  }), [employees, withoutRole]);
  const filteredEmployees = useMemo(() => {
    const search = query.trim().toLocaleLowerCase("nl");
    if (!search) return directoryEmployees;
    return directoryEmployees.filter((employee) => [
      employee.name,
      employee.id,
      employee.email,
      employee.role,
      employee.country,
      employee.location,
    ].some((value) => String(value ?? "").toLocaleLowerCase("nl").includes(search)));
  }, [directoryEmployees, query]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredEmployees.length / ITEMS_PER_PAGE)
  );

  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const visibleEmployees = filteredEmployees.slice(
    startIndex,
    startIndex + ITEMS_PER_PAGE
  );

  const firstEmployee =
    filteredEmployees.length === 0 ? 0 : startIndex + 1;

  const lastEmployee = Math.min(
    startIndex + ITEMS_PER_PAGE,
    filteredEmployees.length
  );

  return (
    <section className="employees-page">
      <div className="employees-header">
        <div>
          {withoutRole && <Link to="/medewerkers">← Terug naar medewerkers</Link>}
          <h1>{withoutRole ? "Medewerkers zonder rol" : "Medewerkers"}</h1>
          <p>Klik op een naam om de gegevens van een medewerker te bekijken.</p>
        </div>

        <div className="employees-header-actions">
          {!withoutRole && <span className="employee-count">{filteredEmployees.length} medewerkers</span>}
          <Button
            variant="secondary"
            onClick={onImportEmployees}
            disabled={withoutRole}
          >
            Importeren
          </Button>
          <Button
            variant="primary"
            onClick={onAddEmployee}
            disabled={withoutRole}
          >
            + Medewerker toevoegen
          </Button>
        </div>
      </div>

      <FormField
        label="Medewerker zoeken"
        type="search"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setCurrentPage(1);
        }}
        placeholder="Zoek op naam, nummer, rol of land"
      />
      <EmployeesTable employees={visibleEmployees} withoutRole={withoutRole} onSelectEmployee={onSelectEmployee} />
      <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setCurrentPage}>
        {filteredEmployees.length === 0
          ? "Geen medewerkers"
          : `Medewerkers ${firstEmployee}–${lastEmployee} van ${filteredEmployees.length}`}
      </Pagination>
    </section>
  );
}

export default Employees;
