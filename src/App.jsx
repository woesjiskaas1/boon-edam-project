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

import ImportEmployees from "./pages/ImportEmployees";

import Login from "./pages/Login";
import Register from "./pages/Register";

import AddEmployee from "./pages/AddEmployee";
import exampleCertificates from "./data/certificates";
import exampleEmployees from "./data/employees";
import { deleteCertificateType, getCertificates, saveCertificateAward, saveCertificateType } from "./services/certificateService";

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

import {
  authenticatePortalUser,
  getPortalProfile,
  invitePortalUser,
  readPortalRegistry,
  registerPortalUser,
  updatePortalUser,
  writePortalRegistry,
} from "./services/portalAccounts";



import "./styles/layout.css";

const portalSessionKey = "boon-edam.portal-session";

function readSessionUser() {
  try {
    const user = JSON.parse(window.sessionStorage.getItem(portalSessionKey));
    if (
      Number.isInteger(user?.id) &&
      typeof user.name === "string" &&
      typeof user.email === "string" &&
      typeof user.accessRoleId === "string"
    ) {
      return user;
    }
  } catch {
    // Ongeldige of geblokkeerde sessieopslag behandelen we als een lege sessie.
  }
  return null;
}

function writeSessionUser(user) {
  try {
    if (user) {
      window.sessionStorage.setItem(portalSessionKey, JSON.stringify(user));
    } else {
      window.sessionStorage.removeItem(portalSessionKey);
    }
  } catch {
    // Inloggen en uitloggen werken ook als de browser sessieopslag blokkeert.
  }
}

function App() {
  const [sessionUser, setSessionUser] = useState(readSessionUser);
  const [portalRegistry, setPortalRegistry] = useState(readPortalRegistry);
  const { portalUsers, invitations } = portalRegistry;
  const signedInAccount = portalUsers.find(({ id }) => id === sessionUser?.id);
  const currentUser = signedInAccount ? getPortalProfile(signedInAccount) : sessionUser;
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

    const exampleNotice = "Je ziet democertificaten met voorbeeldkoppelingen voor medewerkers en ESCO-vaardigheden.";
    getCertificates()
      .then(setCertificates)
      .catch(() => {
        setCertificates(exampleCertificates);
        setUsesExampleCertificates(true);
        setCertificatesNotice(`De certificaten konden niet worden opgehaald. ${exampleNotice}`);
      });
  }, []);


  // Skill toevoegen of bewerken (Skills-pagina van Senn), opgeslagen in de database.
  const handleSaveSkill = async (skill) => {
    if (!skill.id) {
      const created = await createSkill(skill);
      setSkills((current) => [...current, created]);
      return;
    }
    const updated = await updateSkill(skill.id, skill);
    setSkills((current) => current.map((item) => item.id === updated.id ? updated : item));
    setCertificates((current) => current.map((certificate) => certificate.linkedSkills?.length ? {
      ...certificate,
      linkedSkills: certificate.linkedSkills.map((linked) => linked.id === String(updated.id) ? { ...updated, id: linked.id } : linked),
    } : certificate));
  };

  // Skill "verwijderen": in de database zetten we hem uit (is_active = false),
  // zodat oude koppelingen met medewerkers en rollen niet kapotgaan.
  const handleDeleteSkill = async (skillId) => {
    await deactivateSkill(skillId);
    setSkills((current) => current.filter((skill) => skill.id !== skillId));
    setEmployees((current) => current.map((employee) =>
      employee.skills?.includes(skillId)
        ? { ...employee, skills: employee.skills.filter((id) => id !== skillId) }
        : employee
    ));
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

  const handleSaveCertificate = async (certificate) => {
    const saved = await saveCertificateType(certificate);
    setCertificates((current) => certificate.id ? current.map((item) => item.id === saved.id
      ? { ...saved, awards: item.awards, employeeIds: item.employeeIds }
      : item) : [...current, saved]);
  };

  const handleDeleteCertificate = async (certificateId) => {
    await deleteCertificateType(certificateId);
    setCertificates((current) => current.filter((certificate) => certificate.id !== certificateId));
  };

  const handleSaveCertificateAward = async (award) => {
    const saved = await saveCertificateAward(award);
    setCertificates((current) => current.map((certificate) => {
      if (certificate.id !== saved.certificateTypeId) return certificate;
      const awards = (certificate.awards ?? []).filter((item) => item.id !== saved.id);
      awards.push(saved);
      const employeeIds = [...new Set(awards.map((item) => item.employeeId))];
      return { ...certificate, awards, employeeIds };
    }));
  };

  const reloadCertificates = async () => {
    setCertificates(await getCertificates());
    setUsesExampleCertificates(false);
    setCertificatesNotice("");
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

  const startPortalSession = (user) => {
    writeSessionUser(user);
    setSessionUser(user);
    navigate("/");
  };

  const handleLogin = async (credentials) => {
    const user = await authenticatePortalUser(portalRegistry, credentials);
    if (!user) throw new Error("E-mailadres of wachtwoord klopt niet.");
    startPortalSession(user);
  };

  const savePortalRegistry = (nextRegistry) => {
    writePortalRegistry(nextRegistry);
    setPortalRegistry(nextRegistry);
  };

  const handleRegister = async (formData) => {
    const { registry, user } = await registerPortalUser(portalRegistry, formData);
    savePortalRegistry(registry);
    startPortalSession(user);
  };

  // Uitloggen: niemand is meer ingelogd, terug naar het inlogscherm.
  const handleLogout = () => {
    writeSessionUser(null);
    setSessionUser(null);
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
                <ImportEmployees onCancel={() => navigate("/medewerkers")} />
              }
            />
            <Route
              path="/medewerkers/:employeeId"
              element={
                <Employee
                  employees={employees}
                  skills={skills}
                  certificates={certificates}
                  certificatesUnavailable={usesExampleCertificates}
                  onSaveAward={handleSaveCertificateAward}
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
                  certificates={certificates}
                  onSaveSkill={handleSaveSkill}
                  onDeleteSkill={handleDeleteSkill}
                />
              }
            />
            <Route
              path="/certificaten"
              element={
                <Certificates
                  certificates={certificates}
                  employees={usesExampleCertificates ? exampleEmployees : employees}
                  skills={skills}
                  isExample={usesExampleCertificates}
                  notice={certificatesNotice}
                  onSaveCertificate={handleSaveCertificate}
                  onDeleteCertificate={handleDeleteCertificate}
                  onSaveAward={handleSaveCertificateAward}
                  onImported={reloadCertificates}
                />
              }
            />
            <Route
              path="/instellingen"
              element={
                <Settings
                  currentUser={currentUser}
                  portalUsers={signedInAccount ? portalUsers : [...portalUsers, currentUser]}
                  invitations={invitations}
                  onInviteUser={(details) => savePortalRegistry(invitePortalUser(portalRegistry, currentUser, details))}
                  onUpdateUser={(userId, details) => savePortalRegistry(updatePortalUser(portalRegistry, currentUser, userId, details))}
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
                  onBack={() => navigate("/instellingen")}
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
