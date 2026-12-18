import { useEffect, useState } from "react";
import Button from "../atoms/Button";
import Pagination from "../molecules/Pagination";
import SkillCategoryFilter from "../molecules/SkillCategoryFilter";
import { sortSkills, updateSkillSort } from "../../utils/skillSorting";

const SKILLS_PER_PAGE = 15;

export default function SkillsTable({
  skills,
  allSkills,
  certificates,
  employees = [],
  categories,
  categoryFilter,
  onCategoryChange,
  onEdit,
  nameLabel = "Vaardigheid",
  collectionLabel = "Vaardigheden",
  employeeCounts: providedEmployeeCounts,
  emptyMessage = "Er zijn nog geen vaardigheden. Voeg je eerste skill toe.",
}) {
  const [sorts, setSorts] = useState([{ column: "name", direction: "ascending" }]);
  const [currentPage, setCurrentPage] = useState(1);
  const employeeCounts = providedEmployeeCounts ?? new Map(skills.map((skill) => [
    skill.id,
    employees.filter((employee) => employee.skills?.includes(skill.id)).length,
  ]));
  const sortedSkills = sortSkills(skills, employeeCounts, sorts);
  const totalPages = Math.max(1, Math.ceil(sortedSkills.length / SKILLS_PER_PAGE));
  const page = Math.min(currentPage, totalPages);
  const startIndex = (page - 1) * SKILLS_PER_PAGE;
  const endIndex = Math.min(startIndex + SKILLS_PER_PAGE, sortedSkills.length);
  const pageSkills = sortedSkills.slice(startIndex, endIndex);

  useEffect(() => {
    setCurrentPage((current) => Math.min(current, totalPages));
  }, [totalPages]);

  const certificatesBySkill = new Map();
  for (const certificate of [...(certificates ?? [])].sort((first, second) => first.name.localeCompare(second.name, "nl"))) {
    const skillIds = new Set((certificate.linkedSkills ?? []).map(({ id }) => String(id)));
    for (const id of skillIds) {
      if (!certificatesBySkill.has(id)) certificatesBySkill.set(id, []);
      certificatesBySkill.get(id).push(certificate);
    }
  }
  const nameSort = sorts.find((sort) => sort.column === "name");
  const employeeSort = sorts.find((sort) => sort.column === "employees");

  const handleSort = (column) => {
    setSorts((current) => updateSkillSort(current, column));
    setCurrentPage(1);
  };

  const handleCategoryChange = (category) => {
    onCategoryChange(category);
    setCurrentPage(1);
  };

  const sortArrow = (sort) => sort
    ? (sort.direction === "ascending" ? "↑" : "↓")
    : "↕";
  const sortDescription = sorts.map((sort, index) => {
    const direction = sort.direction === "ascending"
      ? sort.column === "name" ? "A–Z" : "laag naar hoog"
      : sort.column === "name" ? "Z–A" : "hoog naar laag";
    return `${index === 0 ? "Eerst" : "daarna bij gelijke waarden"} op ${sort.column === "name" ? nameLabel.toLocaleLowerCase("nl") : "aantal medewerkers"} (${direction})`;
  }).join(", ");

  return (
    <>
      <div className="employees-table-container">
        <table className="employees-table skills-table">
          <caption className="skills-visually-hidden">
            {collectionLabel} met categorie en het aantal gekoppelde medewerkers.
            {certificates && " Per vaardigheid staan de gekoppelde certificaten, diploma’s en kwalificaties vermeld."}
            Klik op {nameLabel} of Medewerkers om de richting te wisselen en die kolom voorrang te geven.
            De andere sortering blijft actief bij gelijke waarden.
          </caption>
          <thead>
            <tr>
              <th scope="col" aria-sort={sorts[0].column === "name" ? nameSort.direction : undefined}>
                <Button
                  className={`skills-sort-trigger${nameSort ? " is-active" : ""}`}
                  onClick={() => handleSort("name")}
                  aria-label={nameSort?.direction === "ascending"
                    ? `Sorteer eerst op ${nameLabel.toLocaleLowerCase("nl")} (Aflopend)`
                    : `Sorteer eerst op ${nameLabel.toLocaleLowerCase("nl")} (Oplopend)`}
                >
                  <span className="skills-sort-label">{nameLabel}</span>
                  <span className="skills-sort-arrow" aria-hidden="true">{sortArrow(nameSort)}</span>
                  {sorts.length > 1 && nameSort && (
                    <span className="skills-sort-priority" aria-hidden="true">
                      {sorts.indexOf(nameSort) + 1}
                    </span>
                  )}
                </Button>
              </th>
              <th scope="col" className="skills-category-column">
                <SkillCategoryFilter
                  skills={allSkills}
                  categories={categories}
                  value={categoryFilter}
                  onChange={handleCategoryChange}
                />
              </th>
              <th
                scope="col"
                className="skills-number"
                aria-sort={sorts[0].column === "employees" ? employeeSort.direction : undefined}
              >
                <Button
                  className={`skills-sort-trigger${employeeSort ? " is-active" : ""}`}
                  onClick={() => handleSort("employees")}
                  aria-label={employeeSort?.direction === "ascending"
                    ? "Sorteer eerst op aantal medewerkers (Aflopend)"
                    : "Sorteer eerst op aantal medewerkers (Oplopend)"}
                >
                  <span className="skills-sort-label">Medewerkers</span>
                  <span className="skills-sort-arrow" aria-hidden="true">{sortArrow(employeeSort)}</span>
                  {sorts.length > 1 && employeeSort && (
                    <span className="skills-sort-priority" aria-hidden="true">
                      {sorts.indexOf(employeeSort) + 1}
                    </span>
                  )}
                </Button>
              </th>
              <th scope="col"><span className="skills-visually-hidden">Acties</span></th>
            </tr>
          </thead>
          <tbody>
            {pageSkills.map((skill) => {
              const linkedCertificates = certificatesBySkill.get(String(skill.id));
              return (
                <tr key={skill.id}>
                  <th scope="row">
                    {skill.name}{certificates && skill.escoUri && <> <span className="esco-tag">ESCO</span></>}
                    {certificates && (
                      <div className="skill-certificates">
                        {linkedCertificates?.length ? (
                          <>
                            <span>Gekoppelde certificaten en diploma’s</span>
                            <ul aria-label={`Certificaten, diploma’s en kwalificaties bij ${skill.name}`}>
                              {linkedCertificates.map((certificate) => <li key={certificate.id}>{certificate.name}</li>)}
                            </ul>
                          </>
                        ) : "Geen certificaten gekoppeld"}
                      </div>
                    )}
                  </th>
                  <td>
                    <span className={`skill-category${skill.category?.trim() ? "" : " skill-category-empty"}`}>
                      {skill.category?.trim() || "Zonder categorie"}
                    </span>
                  </td>
                  <td className="skills-number">
                    {employeeCounts.get(skill.id)}
                  </td>
                  <td className="skills-actions">
                    <Button
                      className="skill-edit-button"
                      onClick={() => onEdit(skill)}
                      aria-label={`${skill.name} bewerken`}
                    >
                      Bewerken
                    </Button>
                  </td>
                </tr>
              );
            })}
            {skills.length === 0 && (
              <tr>
                <td colSpan="4" className="skills-empty">
                  {emptyMessage}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="skills-sort-summary" role="status">{sortDescription}.</p>
      {totalPages > 1 && (
        <Pagination currentPage={page} totalPages={totalPages} onPageChange={setCurrentPage}>
          {pageSkills.length === 1 ? `Vaardigheid ${endIndex}` : `Vaardigheden ${startIndex + 1}–${endIndex}`}
        </Pagination>
      )}
    </>
  );
}
