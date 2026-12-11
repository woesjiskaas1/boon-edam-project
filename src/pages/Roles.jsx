import { useState } from "react";
import Button from "../components/atoms/Button";
import Input from "../components/atoms/Input";
import Select from "../components/atoms/Select";
import RolesTable from "../components/organisms/RolesTable";
import "../styles/roles.css";

// Overzicht van alle rollen, als tabel. Bewerken gebeurt op de detailpagina.
function Roles({ jobRoles, skills, employees, onAddRole, onImport }) {
  // Wat er in het zoekveld staat, en hoe we sorteren.
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("name:ascending");

  // Per rol uitrekenen: hoeveel medewerkers deze rol hebben.
  const rolesWithStats = jobRoles.map((role) => {
    const roleEmployees = employees.filter((employee) =>
      employee.roleIds?.includes(role.id)
    );

    return {
      ...role,
      employeeCount: roleEmployees.length,
    };
  });

  const searchText = search.trim().toLowerCase();
  const filteredRoles = rolesWithStats.filter((role) =>
    [role.name, role.escoTitle, role.description].some((value) =>
      value?.toLowerCase().includes(searchText)
    )
  );

  const [sortField, sortDirection] = sortBy.split(":");
  const direction = sortDirection === "descending" ? -1 : 1;
  const sortedRoles = filteredRoles.sort((a, b) => {
    const difference = sortField === "employees"
      ? a.employeeCount - b.employeeCount
      : a.name.localeCompare(b.name, "nl");
    return difference * direction;
  });

  return (
    <section className="roles-page">
      <div className="employees-header">
        <div>
          <h1>Rollen</h1>
          <p>Alle rollen binnen Boon Edam. Klik op een rol voor de details.</p>
        </div>

        <div className="employees-header-actions">
          <Button variant="secondary" onClick={onImport}>
            Importeren
          </Button>
          <Button variant="primary" onClick={onAddRole}>
            Rol toevoegen
          </Button>
        </div>
      </div>

      <div className="roles-tools">
        <Input
          type="search"
          className="roles-search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Zoek op naam of omschrijving"
          aria-label="Zoek een rol"
        />
        <Select
          className="roles-sort"
          value={sortBy}
          onChange={(event) => setSortBy(event.target.value)}
          aria-label="Rollen sorteren"
        >
          <option value="name:ascending">Naam (Oplopend)</option>
          <option value="name:descending">Naam (Aflopend)</option>
          <option value="employees:ascending">Aantal medewerkers (Oplopend)</option>
          <option value="employees:descending">Aantal medewerkers (Aflopend)</option>
        </Select>
      </div>

      <RolesTable
        roles={sortedRoles}
        skills={skills}
        emptyText={
          jobRoles.length === 0
            ? "Er zijn nog geen rollen."
            : "Geen rollen gevonden. Probeer een ander woord."
        }
      />

      <p className="roles-footer">
        {sortedRoles.length === jobRoles.length
          ? `${jobRoles.length} ${jobRoles.length === 1 ? "rol" : "rollen"}`
          : `${sortedRoles.length} van ${jobRoles.length} rollen`}
      </p>
    </section>
  );
}

export default Roles;
