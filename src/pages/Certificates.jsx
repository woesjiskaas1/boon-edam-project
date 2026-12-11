import { useState } from "react";
import Button from "../components/atoms/Button";
import Select from "../components/atoms/Select";
import ConfirmDeleteDialog from "../components/molecules/ConfirmDeleteDialog";
import CertificateFormDialog from "../components/organisms/CertificateFormDialog";
import CertificateEmployeesDialog from "../components/organisms/CertificateEmployeesDialog";
import CertificateDetailsDialog from "../components/organisms/CertificateDetailsDialog";
import CertificateImportDialog from "../components/organisms/CertificateImportDialog";
import CertificateExpiryOverview from "../components/organisms/CertificateExpiryOverview";
import CertificatesGrid from "../components/organisms/CertificatesGrid";
import { certificateCategories } from "../data/certificates";
import { sortSkills } from "../utils/skillSorting";
import "../styles/skills.css";
import "../styles/certificates.css";

const sortOptions = [
  { value: "name:ascending", label: "Naam (Oplopend)" },
  { value: "name:descending", label: "Naam (Aflopend)" },
  { value: "employees:descending", label: "Aantal medewerkers (Aflopend)" },
  { value: "employees:ascending", label: "Aantal medewerkers (Oplopend)" },
];

function Certificates({ certificates, employees = [], skills = [], isExample = false, notice, onSaveCertificate, onDeleteCertificate, onSaveAward, onImported }) {
  const [editor, setEditor] = useState(null);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isExpiryOpen, setIsExpiryOpen] = useState(false);
  const [selectedCertificateId, setSelectedCertificateId] = useState(null);
  const [certificateDetailsId, setCertificateDetailsId] = useState(null);
  const [certificateToDelete, setCertificateToDelete] = useState(null);
  const [status, setStatus] = useState("");
  const [isReloading, setIsReloading] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [sorts, setSorts] = useState([{ column: "name", direction: "ascending" }]);
  const selectedCertificate = certificates.find((certificate) => certificate.id === selectedCertificateId);
  const certificateDetails = certificates.find((certificate) => certificate.id === certificateDetailsId);
  const showEmployees = (certificate) => setSelectedCertificateId(certificate.id);
  const selectedCategory = categoryFilter.startsWith("category:")
    ? categoryFilter.slice("category:".length)
    : "";
  const categories = [...new Set([
    ...certificateCategories,
    ...certificates.map((certificate) => certificate.category?.trim()).filter(Boolean),
    ...(selectedCategory ? [selectedCategory] : []),
  ])].sort((first, second) => first.localeCompare(second, "nl"));
  const filters = [
    { value: "", label: "Alle categorieën" },
    ...categories.map((category) => ({ value: `category:${category}`, label: category })),
  ];
  if (categoryFilter === "uncategorized" || certificates.some((certificate) => !certificate.category?.trim())) {
    filters.push({ value: "uncategorized", label: "Zonder categorie" });
  }

  const matchingCertificates = certificates.filter((certificate) => {
    if (!categoryFilter) return true;
    const category = certificate.category?.trim() || "";
    return categoryFilter === "uncategorized" ? category === "" : category === selectedCategory;
  });
  const employeeCounts = new Map(certificates.map((certificate) => [
    certificate.id, certificate.employeeIds.length,
  ]));
  const visibleCertificates = sortSkills(matchingCertificates, employeeCounts, sorts);
  const primarySort = sorts[0];

  const handleSortChange = (event) => {
    const [column, direction] = event.target.value.split(":");
    setSorts((currentSorts) => [
      { column, direction },
      ...currentSorts.filter((sort) => sort.column !== column),
    ]);
  };

  const openEditor = (certificate = null) => {
    setStatus("");
    setEditor({ certificate });
  };

  const handleSave = async (certificate) => {
    await onSaveCertificate(certificate);
    setStatus(`${certificate.name} is ${certificate.id ? "bijgewerkt" : "toegevoegd"}.`);
  };

  const handleDelete = async (certificate) => {
    await onDeleteCertificate(certificate.id);
    setEditor(null);
    setStatus(`${certificate.name} is verwijderd.`);
  };

  const reload = async () => {
    setIsReloading(true);
    setStatus("Certificaten ophalen…");
    try {
      await onImported();
      setStatus("Het certificatenregister is opgehaald.");
    } catch (error) {
      setStatus(error.message);
    } finally {
      setIsReloading(false);
    }
  };

  return (
    <section className="skills-page certificates-page" aria-labelledby="certificates-page-title">
      <header className="employees-header skills-header">
        <div>
          <h1 id="certificates-page-title">Certificaten</h1>
          <p>{notice || "Beheer certificaattypen, behaalde certificaten en diploma’s."}</p>
        </div>
        <div className="employees-header-actions">
          <Button variant="secondary" aria-expanded={isExpiryOpen} aria-controls="certificate-expiry-view" onClick={() => setIsExpiryOpen((current) => !current)}>
            {isExpiryOpen ? "Certificaattypen" : "Vervaloverzicht"}
          </Button>
          <Button variant="secondary" aria-haspopup="dialog" onClick={() => setIsImportOpen(true)}>
            Certificaten importeren
          </Button>
          {isExample ? <Button variant="primary" disabled={isReloading} onClick={reload}>Opnieuw ophalen</Button> : (
            <Button variant="primary" onClick={() => openEditor()}>
              <span aria-hidden="true">+</span> Certificaat toevoegen
            </Button>
          )}
        </div>
      </header>

      <div id="certificate-expiry-view" hidden={!isExpiryOpen}>
        <CertificateExpiryOverview certificates={certificates} employees={employees} isExample={isExample} />
      </div>

      {!isExpiryOpen && (
        <>
          <div className="certificates-toolbar">
            <div className="certificates-filters" role="group" aria-label="Filter op categorie">
              {filters.map(({ value, label }) => (
                <Button
                  key={value}
                  className="certificates-filter"
                  aria-pressed={categoryFilter === value}
                  onClick={() => setCategoryFilter(value)}
                >
                  {label}
                </Button>
              ))}
            </div>
            <label className="certificates-sort">
              <span>Sorteren</span>
              <Select value={`${primarySort.column}:${primarySort.direction}`} onChange={handleSortChange}>
                {sortOptions.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
              </Select>
            </label>
          </div>

          <CertificatesGrid
            certificates={visibleCertificates}
            total={certificates.length}
            onShowDetails={(certificate) => setCertificateDetailsId(certificate.id)}
            onShowEmployees={showEmployees}
            onEdit={isExample ? undefined : openEditor}
          />

          <p className="certificates-result" role="status" aria-atomic="true">
            {categoryFilter ? `${visibleCertificates.length} van ` : ""}
            {certificates.length} {certificates.length === 1 ? "certificaattype" : "certificaattypen"}
          </p>
        </>
      )}
      <p className="skills-status" role="status">{status}</p>

      {isImportOpen && (
        <CertificateImportDialog
          onClose={() => setIsImportOpen(false)}
          onImported={async (result) => {
            await onImported(result);
            if (result.counts.added || result.counts.updated) setCategoryFilter("");
          }}
        />
      )}

      {certificateDetails && (
        <CertificateDetailsDialog
          certificate={certificateDetails}
          onShowEmployees={showEmployees}
          onClose={() => setCertificateDetailsId(null)}
        />
      )}

      {selectedCertificate && (
        <CertificateEmployeesDialog
          certificate={selectedCertificate}
          employees={employees}
          isExample={isExample}
          onSaveAward={onSaveAward}
          onClose={() => setSelectedCertificateId(null)}
        />
      )}

      {editor && (
        <CertificateFormDialog
          certificate={editor.certificate}
          certificates={certificates}
          skills={skills}
          categories={categories}
          defaultCategory={selectedCategory}
          onSave={handleSave}
          onDelete={(certificate) => {
            setStatus("");
            setCertificateToDelete(certificate);
          }}
          onClose={() => setEditor(null)}
        />
      )}

      {certificateToDelete && (
        <ConfirmDeleteDialog
          title="Certificaattype verwijderen?"
          description={`Weet je zeker dat je het type “${certificateToDelete.name}” wilt verwijderen? Een type met behaalde certificaten blijft bewaard.`}
          onConfirm={() => handleDelete(certificateToDelete)}
          onClose={() => setCertificateToDelete(null)}
        />
      )}
    </section>
  );
}

export default Certificates;
