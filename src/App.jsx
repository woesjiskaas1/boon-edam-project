import { useEffect, useState } from "react";
import { Routes, Route, Navigate, useNavigate } from "react-router";
import PortalLayout from "./templates/PortalLayout";

import Dashboard from "./pages/Dashboard";
import Employees from "./pages/Employees";
import Employee from "./pages/Employee";
import Roles from "./pages/Roles";
import AddRole from "./pages/AddRole";
import Role from "./pages/Role";

import Profile from "./pages/Profile";
import Settings from "./pages/Settings";
import SkillsMatrix from "./pages/SkillsMatrix";
import LocationSettings from "./pages/LocationSettings";
import initialCountries from "./data/countries";
import initialLocations from "./data/locations";
import Skills from "./pages/Skills";
import Certificates from "./pages/Certificates";

import ImportData from "./pages/ImportData";
import skillCategories from "./data/skillCategories";

import Login from "./pages/Login";
import Register from "./pages/Register";

import AddEmployee from "./pages/AddEmployee";
import exampleCertificates, { certificateCategories } from "./data/certificates";
import exampleEmployees from "./data/employees";
import { getCertificates } from "./services/certificateService";

import {
  getEmployees,
  getJobRoles,
  getSkills,
  createEmployee,
  createSkill,
  updateSkill,
  deactivateSkill,
  addEmployeeToRole,
  createJobRole,
  updateEmployee,
  updateJobRoleName,
  updateJobRoleSkills,
  removeEmployeeFromRole,
} from "./services/employeeService";

import initialPortalUsers, { invitations as initialInvitations } from "./data/portalUsers";



import "./styles/layout.css";


function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [portalUsers, setPortalUsers] = useState(initialPortalUsers);
  const [invitations, setInvitations] = useState(initialInvitations);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [employees, setEmployees] = useState([]);
  const [employeesError, setEmployeesError] = useState("");
  const [jobRoles, setJobRoles] = useState([]);
  const [skills, setSkills] = useState([]);
  const [certificates, setCertificates] = useState([]);
  // Landen en vestigingen: nog geen database, dus we beginnen met de vaste lijsten.
  const [countries, setCountries] = useState(initialCountries);
  const [locations, setLocations] = useState(initialLocations);
  const [certificatesNotice, setCertificatesNotice] = useState("");
  const [usesExampleCertificates, setUsesExampleCertificates] = useState(false);
  // Met navigate ga je in de code naar een andere URL.
  const navigate = useNavigate();

  // Haalt de medewerkers één keer op uit de database, als de app start.
  useEffect(() => {
    getEmployees()
      .then((loadedEmployees) => setEmployees(loadedEmployees))
      .catch((error) => setEmployeesError(error.message));

    // Ook de rollen en skills komen nu uit de database.
    getJobRoles()
      .then((loadedRoles) => setJobRoles(loadedRoles))
      .catch((error) => setEmployeesError(error.message));

    // Alleen skills uit de database. Geen voorbeeldskills meer als terugval:
    // zo zie je nooit per ongeluk data uit src/data/skills.js.
    getSkills()
      .then((loadedSkills) => setSkills(loadedSkills))
      .catch((error) => setEmployeesError(error.message));

    const exampleNotice = "Je ziet voorbeeldcertificaten met fictieve medewerkeraantallen.";
    getCertificates()
      .then((loadedCertificates) => {
        if (loadedCertificates.length > 0) {
          setCertificates(loadedCertificates);
        } else {
          setCertificates(exampleCertificates);
          setUsesExampleCertificates(true);
          setCertificatesNotice(exampleNotice);
        }
      })
      .catch(() => {
        setCertificates(exampleCertificates);
        setUsesExampleCertificates(true);
        setCertificatesNotice(`De certificaten konden niet worden opgehaald. ${exampleNotice}`);
      });
  }, []);


  // Skill toevoegen of bewerken (Skills-pagina van Senn), opgeslagen in de database.
  const handleSaveSkill = async (skill) => {
    try {
      if (skill.id) {
        // De categorie staat (nog) niet in de database; we houden hem in de state.
        const updated = { ...(await updateSkill(skill.id, skill.name)), category: skill.category ?? "" };
        setSkills((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      } else {
        const created = { ...(await createSkill(skill.name)), category: skill.category ?? "" };
        setSkills((current) => [...current, created]);
      }
    } catch (error) {
      setEmployeesError(error.message);
    }
  };

  // Skill "verwijderen": in de database zetten we hem uit (is_active = false),
  // zodat oude koppelingen met medewerkers en rollen niet kapotgaan.
  const handleDeleteSkill = async (skillId) => {
    try {
      await deactivateSkill(skillId);
      setSkills((current) => current.filter((skill) => skill.id !== skillId));
      setEmployees((current) => current.map((employee) =>
        employee.skills?.includes(skillId)
          ? { ...employee, skills: employee.skills.filter((id) => id !== skillId) }
          : employee
      ));
    } catch (error) {
      setEmployeesError(error.message);
    }
  };

  // Gegevens van een medewerker opslaan. Rollen blijven zoals ze waren.
  // Gaat het mis, dan vangt de pagina Employee de fout op.
  const handleUpdateEmployee = async (employee, formData) => {
    const updated = await updateEmployee(employee.databaseId, formData);
    setEmployees((current) =>
      current.map((item) =>
        item.id === employee.id ? { ...updated, roleIds: item.roleIds, role: item.role } : item
      )
    );
  };

  // Nieuwe rol opslaan (Rol toevoegen) en daarna naar de detailpagina.
  // Gaat het mis, dan vangt de pagina AddRole de fout op.
  const handleAddRole = async (roleData) => {
    const newRole = await createJobRole(roleData);
    setJobRoles((current) => [...current, newRole]);
    // Nieuwe ESCO-skills die de backend heeft aangemaakt, opnieuw ophalen.
    getSkills().then(setSkills).catch(() => {});
    navigate(`/rollen/${newRole.id}`);
  };

  // Een rol een andere (Boon Edam-)naam geven.
  const handleRenameRole = async (roleId, name) => {
    const updatedRole = await updateJobRoleName(roleId, name);
    setJobRoles((current) =>
      current.map((role) => (role.id === updatedRole.id ? updatedRole : role))
    );
  };

  // Slaat de nieuwe lijst skills van een rol op, en zet de bijgewerkte
  // rol daarna in de state. Gaat het mis, dan vangt de pagina Role de fout op.
  const handleUpdateRoleSkills = async (roleId, skillIds) => {
    const updatedRole = await updateJobRoleSkills(roleId, skillIds);
    setJobRoles((current) =>
      current.map((role) => (role.id === updatedRole.id ? updatedRole : role))
    );
  };

  // Geeft een medewerker een extra rol, in de database én in de state.
  // Gaat het mis, dan vangt de pagina Role de fout op.
  const handleAddEmployeeToRole = async (employee, role) => {
    await addEmployeeToRole(employee.databaseId, role.id);
    setEmployees((current) =>
      current.map((item) => {
        if (item.id !== employee.id) {
          return item;
        }
        return {
          ...item,
          roleIds: [...(item.roleIds ?? []), role.id],
          role: item.role ? `${item.role}, ${role.name}` : role.name,
        };
      })
    );
  };

  // Haalt een rol weg bij een medewerker, in de database én in de state.
  const handleRemoveEmployeeFromRole = async (employee, role) => {
    await removeEmployeeFromRole(employee.databaseId, role.id);
    setEmployees((current) =>
      current.map((item) => {
        if (item.id !== employee.id) {
          return item;
        }
        const roleIds = (item.roleIds ?? []).filter((id) => id !== role.id);
        // De tekst met rolnamen opnieuw maken uit de rollen die overblijven.
        const roleNames = jobRoles
          .filter((jobRole) => roleIds.includes(jobRole.id))
          .map((jobRole) => jobRole.name);
        return { ...item, roleIds, role: roleNames.join(", ") };
      })
    );
  };

  // Certificaten (Senn): nog voorbeelddata, niet in de database.
  const handleSaveCertificate = (certificate) => {
    setCertificates((current) =>
      certificate.id
        ? current.map((item) => item.id === certificate.id ? certificate : item)
        : [...current, { ...certificate, id: `certificate-${crypto.randomUUID()}` }]
    );
  };

  const handleDeleteCertificate = (certificateId) => {
    setCertificates((current) => current.filter((certificate) => certificate.id !== certificateId));
  };


  // Slaat een nieuwe medewerker op in de database
  // en zet hem daarna achteraan in de lijst.
  // "async": we wachten op de backend. Gaat er iets mis, dan gooit
  // createEmployee een fout; die vangt de pagina AddEmployee op.
  // ---------- Landen en vestigingen (alleen in de state, nog geen database) ----------
  const handleAddCountry = (name) => {
    // Nieuwe landen hebben (nog) geen vlag; die staan alleen in assets/flags.svg.
    setCountries((current) => [...current, { code: "", name }]);
  };

  const handleDeleteCountry = (name) => {
    setCountries((current) => current.filter((country) => country.name !== name));
  };

  const handleAddLocation = (country, name) => {
    // Een uniek id maken uit land + naam, bijv. "spanje-madrid".
    const id = `${country}-${name}`.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    setLocations((current) => [...current, { id, name, country }]);
  };

  const handleDeleteLocation = (id) => {
    setLocations((current) => current.filter((location) => location.id !== id));
  };

  // Eén medewerker uit een importbestand opslaan, zonder van pagina te wisselen.
  // Gaat het mis, dan vangt de pagina ImportEmployees de fout op.
  const handleImportEmployee = async (formData) => {
    const savedEmployee = await createEmployee(formData);
    const selectedRoles = jobRoles.filter((role) => formData.roleIds.includes(role.id));
    setEmployees((current) => [
      ...current,
      {
        ...savedEmployee,
        roleIds: formData.roleIds,
        role: selectedRoles.map((role) => role.name).join(", "),
        skills: formData.skillIds,
      },
    ]);
  };

  // ---------- Importeren (rollen, skills, certificaten, landen) ----------
  // Elke functie slaat één rij uit het importbestand op. Gaat het mis, dan
  // gooit hij een fout; die vangt de pagina ImportData op en toont hem per rij.

  // Eén rol opslaan, zonder naar de detailpagina te gaan (anders dan handleAddRole).
  const handleImportRole = async (roleData) => {
    const newRole = await createJobRole(roleData);
    setJobRoles((current) => [...current, newRole]);
  };

  // Eén skill opslaan. De categorie staat (nog) niet in de database: die
  // bewaren we in de state, net als bij handleSaveSkill.
  const handleImportSkill = async ({ name, category }) => {
    const created = await createSkill(name);
    setSkills((current) => [...current, { ...created, category }]);
  };

  // Eén certificaat toevoegen. Certificaten gaan nog niet naar de database.
  const handleImportCertificate = async ({ name, category, description }) => {
    setCertificates((current) => [
      ...current,
      { id: `certificate-${crypto.randomUUID()}`, name, category, description, employeeIds: [] },
    ]);
  };

  // Eén land (en eventueel een vestiging) toevoegen. Staat het land er al,
  // dan voegen we het niet nog eens toe. We gebruiken "current" (de nieuwste
  // state), omdat er tijdens het importeren al rijen bij gekomen kunnen zijn.
  const handleImportLocation = async ({ country, location }) => {
    setCountries((current) =>
      current.some((item) => item.name === country.name) ? current : [...current, { code: country.code, name: country.name }]
    );
    if (location) {
      const id = `${country.name}-${location}`.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      setLocations((current) =>
        current.some((item) => item.id === id) ? current : [...current, { id, name: location, country: country.name }]
      );
    }
  };

  const handleAddEmployee = async (formData) => {
    const savedEmployee = await createEmployee(formData);

    // De namen van de gekozen rollen, voor in de lijst.
    const selectedRoles = jobRoles.filter((role) => formData.roleIds.includes(role.id));

    const newEmployee = {
      ...savedEmployee,
      roleIds: formData.roleIds,
      role: selectedRoles.map((role) => role.name).join(", "),
      skills: formData.skillIds,
    };

    setEmployees((current) => [...current, newEmployee]);
    navigate("/medewerkers");
  };

  // Inloggen: de gebruiker wordt de ingelogde gebruiker.
  const handleLogin = (user) => {
    setCurrentUser(user);
    navigate("/");
  };

  // Registreren: maak een account met de rol uit de uitnodiging.
  const handleRegister = (formData) => {
    const email = formData.email.trim().toLowerCase();
    const invitation = invitations.find(
      (item) => item.email.toLowerCase() === email
    );
    const highestId = Math.max(...portalUsers.map((user) => user.id));

    const newUser = {
      id: highestId + 1,
      name: formData.name.trim(),
      email: email,
      password: formData.password,
      accessRoleId: invitation.accessRoleId,
    };

    setPortalUsers((current) => [...current, newUser]);
    setInvitations((current) =>
      current.filter((item) => item.email.toLowerCase() !== email)
    );
    handleLogin(newUser);
  };

  // Uitloggen: niemand is meer ingelogd, terug naar het inlogscherm.
  const handleLogout = () => {
    setCurrentUser(null);
    navigate("/login");
  };

  // Niet ingelogd? Dan bestaan alleen de URL's voor inloggen en registreren.
  if (!currentUser) {
    return (
      <Routes>
        <Route
          path="/login"
          element={
            <Login
              portalUsers={portalUsers}
              onLogin={handleLogin}
              onShowRegister={() => navigate("/registreren")}
            />
          }
        />
        <Route
          path="/registreren"
          element={
            <Register
              portalUsers={portalUsers}
              invitations={invitations}
              onRegister={handleRegister}
              onShowLogin={() => navigate("/login")}
            />
          }
        />
        {/* Elke andere URL: eerst inloggen */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <PortalLayout
      currentUser={currentUser}
      onNavigate={navigate}
      onLogout={handleLogout}
      isSidebarCollapsed={isSidebarCollapsed}
      onSidebarToggle={() => setIsSidebarCollapsed((collapsed) => !collapsed)}
      notice={employeesError && (
        <p className="auth-error" role="alert">
          {employeesError} Draait de backend?
        </p>
      )}
    >
          <Routes>
            <Route
              path="/"
              element={<Dashboard currentUser={currentUser} employees={employees} />}
            />
            <Route
              path="/medewerkers"
              element={
                <Employees
                  employees={employees}
                  onAddEmployee={() => navigate("/medewerkers/toevoegen")}
                  onImportEmployees={() => navigate("/medewerkers/importeren")}
                  onSelectEmployee={(employeeId) => navigate(`/medewerkers/${employeeId}`)}
                />
              }
            />
            <Route
              path="/medewerkers/toevoegen"
              element={
                <AddEmployee
                  employeeRoles={jobRoles}
                  countries={countries}
                  locations={locations}
                  skills={skills}
                  onSave={handleAddEmployee}
                  onCancel={() => navigate("/medewerkers")}
                />
              }
            />
            <Route
              path="/medewerkers/importeren"
              element={
                <ImportData
                  type="employees"
                  context={{ employees, jobRoles, skills, countries, locations }}
                  onImportRow={handleImportEmployee}
                  onCancel={() => navigate("/medewerkers")}
                />
              }
            />
            <Route
              path="/medewerkers/:employeeId"
              element={
                <Employee
                  employees={employees}
                  skills={skills}
                  jobRoles={jobRoles}
                  countries={countries}
                  locations={locations}
                  onBack={() => navigate("/medewerkers")}
                  onUpdate={handleUpdateEmployee}
                  onAddRole={handleAddEmployeeToRole}
                  onRemoveRole={handleRemoveEmployeeFromRole}
                />
              }
            />
            <Route
              path="/rollen"

              element={
                <Roles
                  jobRoles={jobRoles}
                  skills={skills}
                  employees={employees}
                  onAddRole={() => navigate("/rollen/nieuw")}
                  onImport={() => navigate("/rollen/importeren")}
                />
              }
            />
            <Route
              path="/rollen/importeren"
              element={
                <ImportData
                  type="roles"
                  context={{ jobRoles, skills }}
                  onImportRow={handleImportRole}
                  notice="Rollen opslaan werkt pas als de backend POST /job-roles heeft (Alex)."
                  onCancel={() => navigate("/rollen")}
                />
              }
            />
            <Route
              path="/rollen/nieuw"
              element={
                <AddRole
                  skills={skills}
                  onSave={handleAddRole}
                  onCancel={() => navigate("/rollen")}
                />
              }
            />
            <Route
              path="/rollen/:roleId"
              element={
                <Role
                  jobRoles={jobRoles}
                  skills={skills}
                  employees={employees}
                  onBack={() => navigate("/rollen")}
                  onAddEmployee={handleAddEmployeeToRole}
                  onUpdateSkills={handleUpdateRoleSkills}
                  onRemoveEmployee={handleRemoveEmployeeFromRole}
                  onRename={handleRenameRole}
                />
              }
            />
            <Route
              path="/skills"
              element={
                <Skills
                  skills={skills}
                  employees={employees}
                  onSaveSkill={handleSaveSkill}
                  onDeleteSkill={handleDeleteSkill}
                  onImport={() => navigate("/skills/importeren")}
                />
              }
            />
            <Route
              path="/skills/importeren"
              element={
                <ImportData
                  type="skills"
                  context={{ skills, categories: skillCategories }}
                  onImportRow={handleImportSkill}
                  notice="Skills opslaan werkt pas als de backend POST /skills heeft (Alex). De categorie bewaart de database nog niet."
                  onCancel={() => navigate("/skills")}
                />
              }
            />
            <Route
              path="/certificaten"
              element={
                <Certificates
                  certificates={certificates}
                  employees={usesExampleCertificates ? exampleEmployees : employees}
                  isExample={usesExampleCertificates}
                  notice={certificatesNotice}
                  onSaveCertificate={handleSaveCertificate}
                  onDeleteCertificate={handleDeleteCertificate}
                  onImport={() => navigate("/certificaten/importeren")}
                />
              }
            />
            <Route
              path="/certificaten/importeren"
              element={
                <ImportData
                  type="certificates"
                  context={{ certificates, categories: certificateCategories }}
                  onImportRow={handleImportCertificate}
                  notice="Certificaten worden nog niet in de database opgeslagen: na verversen zijn ze weg."
                  onCancel={() => navigate("/certificaten")}
                />
              }
            />
            <Route
              path="/instellingen"
              element={
                <Settings
                  currentUser={currentUser}
                  portalUsers={portalUsers}
                  onOpenLocations={() => navigate("/instellingen/landen-en-vestigingen")}
                />
              }
            />
            <Route
              path="/instellingen/landen-en-vestigingen"
              element={
                <LocationSettings
                  countries={countries}
                  locations={locations}
                  employees={employees}
                  onAddCountry={handleAddCountry}
                  onDeleteCountry={handleDeleteCountry}
                  onAddLocation={handleAddLocation}
                  onDeleteLocation={handleDeleteLocation}
                  onImport={() => navigate("/instellingen/landen-en-vestigingen/importeren")}
                  onBack={() => navigate("/instellingen")}
                />
              }
            />
            <Route
              path="/instellingen/landen-en-vestigingen/importeren"
              element={
                <ImportData
                  type="locations"
                  context={{ countries, locations }}
                  onImportRow={handleImportLocation}
                  notice="Landen en vestigingen staan nog niet in de database: na verversen zijn ze weg."
                  onCancel={() => navigate("/instellingen/landen-en-vestigingen")}
                />
              }
            />
            <Route
              path="/skills-matrix"
              element={
                <SkillsMatrix employees={employees} skills={skills} jobRoles={jobRoles} />
              }
            />
            <Route path="/profiel" element={<Profile />} />

            {/* Al ingelogd of onbekende URL: naar het dashboard */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
    </PortalLayout>
  );
}

export default App;
