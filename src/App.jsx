import { useEffect, useState } from "react";
import { Routes, Route, Navigate, useLocation, useNavigate } from "react-router";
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
import initialLocations from "./data/locations";
import Skills from "./pages/Skills";
import Certificates from "./pages/Certificates";

import ImportData from "./pages/ImportData";
import ImportAll from "./pages/ImportAll";
import skillCategories from "./data/skillCategories";

import Login from "./pages/Login";
import Register from "./pages/Register";

import AddEmployee from "./pages/AddEmployee";
import exampleCertificates, { certificateCategories } from "./data/certificates";
import exampleEmployees from "./data/employees";
import { deleteCertificateType, getCertificates, saveCertificateAward, saveCertificateType } from "./services/certificateService";
import {
  getCountriesAndLocations,
  ensureCountry,
  deleteCountry,
  ensureLocation,
  deleteLocation,
} from "./services/locationService";
import { allCountries, findCountryCode } from "./utils/worldCountries";

import {
  getEmployees,
  getJobRoles,
  getSkills,
  createEmployee,
  deleteEmployee,
  createSkill,
  updateSkill,
  deactivateSkill,
  addEmployeeToRole,
  createJobRole,
  updateEmployee,
  updateJobRoleName,
  updateJobRoleSkills,
  removeEmployeeFromRole,
  isMissingRoute,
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
import {
  createPortalInvitation,
  deletePortalInvitation,
  getPortalInvitations,
} from "./services/portalInvitationService";



import "./styles/layout.css";

const portalSessionKey = "boon-edam.portal-session";

function readSessionUser() {
  try {
    const saved = window.localStorage.getItem(portalSessionKey) ?? window.sessionStorage.getItem(portalSessionKey);
    const user = JSON.parse(saved);
    if (
      (Number.isInteger(user?.id) || /^db-\d+$/.test(user?.id ?? "")) &&
      typeof user.name === "string" &&
      typeof user.email === "string" &&
      typeof user.accessRoleId === "string"
    ) {
      try {
        window.localStorage.setItem(portalSessionKey, JSON.stringify(user));
        window.sessionStorage.removeItem(portalSessionKey);
      } catch {
        // Keep a valid session even when persistent browser storage is blocked.
      }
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
      window.localStorage.setItem(portalSessionKey, JSON.stringify(user));
      window.sessionStorage.removeItem(portalSessionKey);
    } else {
      window.localStorage.removeItem(portalSessionKey);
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
  const [employeesStatus, setEmployeesStatus] = useState("loading");
  const [employeesError, setEmployeesError] = useState("");
  const [jobRoles, setJobRoles] = useState([]);
  const [skills, setSkills] = useState([]);
  const [certificates, setCertificates] = useState([]);
  // Landen en vestigingen: eerst de vaste lijsten, daarna (als het lukt) uit de database.
  const [countries, setCountries] = useState(allCountries);
  const [locations, setLocations] = useState(initialLocations);
  // Staan landen en vestigingen in de database? Zo niet (de route bestaat nog
  // niet), dan werkt dat onderdeel alleen in de state, zoals eerst.
  const [locationsInDatabase, setLocationsInDatabase] = useState(false);
  const [certificatesNotice, setCertificatesNotice] = useState("");
  const [usesExampleCertificates, setUsesExampleCertificates] = useState(false);
  // Met navigate ga je in de code naar een andere URL.
  const navigate = useNavigate();
  const { state: routeState } = useLocation();

  // Haalt de medewerkers één keer op uit de database, als de app start.
  useEffect(() => {
    getPortalInvitations()
      .then((savedInvitations) => {
        setPortalRegistry((current) => {
          const byEmail = new Map(current.invitations.map((item) => [item.email.toLowerCase(), item]));
          savedInvitations.forEach((item) => byEmail.set(item.email.toLowerCase(), item));
          const next = { ...current, invitations: [...byEmail.values()] };
          writePortalRegistry(next);
          return next;
        });
      })
      .catch(() => {});

    getEmployees()
      .then((loadedEmployees) => {
        setEmployees(loadedEmployees);
        setEmployeesStatus("ready");
      })
      .catch((error) => {
        setEmployeesError(error.message);
        setEmployeesStatus("error");
      });

    // Ook de rollen en skills komen nu uit de database.
    getJobRoles()
      .then((loadedRoles) => setJobRoles(loadedRoles))
      .catch((error) => setEmployeesError(error.message));

    // Alleen skills uit de database. Geen voorbeeldskills meer als terugval:
    // zo zie je nooit per ongeluk data uit src/data/skills.js.
    getSkills()
      .then((loadedSkills) => setSkills(loadedSkills))
      .catch((error) => setEmployeesError(error.message));

    getCountriesAndLocations()
      .then((loaded) => {
        setCountries(loaded.countries);
        setLocations(loaded.locations);
        setLocationsInDatabase(true);
      })
      .catch(() => {
        // De backend heeft (nog) geen /countries: dan de vaste lijsten.
        setLocationsInDatabase(false);
      });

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

  const handleDeleteEmployee = async (employee) => {
    await deleteEmployee(employee.databaseId);
    setEmployees((current) => current.filter((item) => item.id !== employee.id));
    setCertificates((current) => current.map((certificate) => {
      const awards = (certificate.awards ?? []).filter(
        (award) => String(award.employeeId) !== String(employee.databaseId)
      );
      return {
        ...certificate,
        awards,
        employeeIds: [...new Set(awards.map((award) => String(award.employeeId)))],
      };
    }));
    navigate("/medewerkers");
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
  // ---------- Landen en vestigingen ----------
  // Staan landen in de database (de backend kent /countries), dan eerst daar
  // opslaan en daarna in de state. Anders alleen in de state (na verversen weg).

  // Doet een verzoek naar de database als dat kan. Geeft het antwoord terug,
  // of null als we zonder database werken. Bestaat de route niet (meer),
  // dan schakelen we over op alleen de state.
  const tryDatabase = async (call) => {
    if (!locationsInDatabase) return null;
    try {
      return await call();
    } catch (error) {
      if (!isMissingRoute(error)) throw error;
      setLocationsInDatabase(false);
      return null;
    }
  };

  // Toevoegen aan de state, maar niet dubbel.
  const addCountryToState = (country) => {
    setCountries((current) => (current.some((item) => item.name === country.name) ? current : [...current, country]));
  };
  const addLocationToState = (location) => {
    setLocations((current) =>
      current.some((item) => item.country === location.country && item.name === location.name)
        ? current
        : [...current, location]
    );
  };
  // Id voor een vestiging die alleen in de state staat, bijv. "spanje-madrid".
  const localLocationId = (country, name) => `${country}-${name}`.toLowerCase().replace(/[^a-z0-9]+/g, "-");

  const handleAddCountry = async (name, countryCode = "") => {
    try {
      // De landcode zoeken we op: "Spanje" -> "es" (zie utils/worldCountries.js).
      const code = (countryCode || findCountryCode(name)).toLowerCase();
      const saved = await tryDatabase(() => ensureCountry({ name, code }));
      addCountryToState(saved ?? { code, name });
    } catch (error) {
      setEmployeesError(error.message);
    }
  };

  const handleDeleteCountry = async (name) => {
    try {
      const country = countries.find((item) => item.name === name);
      if (country?.id) {
        // De backend weigert een land met vestigingen: die dus eerst weghalen.
        await tryDatabase(async () => {
          for (const location of locations.filter((item) => item.country === name)) {
            await deleteLocation(location.id);
          }
          await deleteCountry(country.id);
          return true;
        });
      }
      setCountries((current) => current.filter((item) => item.name !== name));
      setLocations((current) => current.filter((location) => location.country !== name));
    } catch (error) {
      setEmployeesError(error.message);
    }
  };

  const handleAddLocation = async (countryName, name) => {
    try {
      const country = countries.find((item) => item.name === countryName);
      const saved = await tryDatabase(async () => {
        const savedCountry = await ensureCountry({ name: countryName, code: country?.code });
        return ensureLocation({ name, countryId: savedCountry.id });
      });
      addLocationToState({ id: saved?.id ?? localLocationId(countryName, name), name, country: countryName });
    } catch (error) {
      setEmployeesError(error.message);
    }
  };

  const handleDeleteLocation = async (id) => {
    try {
      // Een getal = een vestiging uit de database.
      if (/^\d+$/.test(String(id))) await tryDatabase(() => deleteLocation(id));
      setLocations((current) => current.filter((location) => location.id !== id));
    } catch (error) {
      setEmployeesError(error.message);
    }
  };

  // Eén medewerker uit een importbestand opslaan, zonder van pagina te wisselen.
  // Gaat het mis, dan vangt de pagina ImportEmployees de fout op.
  const handleImportEmployee = async (formData, { jobRoles: availableRoles = jobRoles } = {}) => {
    const roleLabel = (roleIds) => availableRoles
      .filter((role) => roleIds.includes(role.id))
      .map((role) => role.name)
      .join(", ");
    const savedEmployee = await createEmployee(formData).catch((error) => {
      if (error.importedEmployee) {
        const employee = {
          ...error.importedEmployee,
          role: roleLabel(error.importedEmployee.roleIds),
        };
        setEmployees((current) => current.some((item) => item.databaseId === employee.databaseId)
          ? current
          : [...current, employee]);
        error.importedEmployee = employee;
      }
      throw error;
    });
    const employee = {
      ...savedEmployee,
      roleIds: formData.roleIds,
      role: roleLabel(formData.roleIds),
      skills: formData.skillIds,
    };
    setEmployees((current) => [...current, employee]);
    return employee;
  };

  // ---------- Importeren (rollen, skills, certificaten, landen) ----------
  // Elke functie slaat één rij uit het importbestand op. Gaat het mis, dan
  // gooit hij een fout; die vangt de pagina ImportData op en toont hem per rij.

  // Eén rol opslaan, zonder naar de detailpagina te gaan (anders dan handleAddRole).
  const handleImportRole = async (roleData) => {
    const newRole = await createJobRole(roleData);
    setJobRoles((current) => [...current, newRole]);
    return newRole;
  };

  // Eén skill opslaan, met categorie. Geeft de backend (nog) geen categorie
  // terug, dan houden we die uit het bestand in de state.
  const handleImportSkill = async ({ name, category }) => {
    const created = await createSkill({ name, category });
    const skill = { ...created, category: created.category || category };
    setSkills((current) => [...current, skill]);
    return skill;
  };

  // Eén certificaattype toevoegen (Algemeen importeren), met de opslagfunctie
  // van Senn (saveCertificateType). Staan er nog voorbeeldcertificaten in
  // beeld, dan halen we die weg: vanaf nu zie je de echte uit de database.
  // Behaalde certificaten (wie heeft wat, tot wanneer) importeer je met
  // "Certificaten importeren" op de certificatenpagina van Senn.
  const handleImportCertificate = async ({ name, category }) => {
    const saved = await saveCertificateType({ name, category, kind: "certificate", skillIds: [] });
    if (usesExampleCertificates) {
      setUsesExampleCertificates(false);
      setCertificatesNotice("");
    }
    setCertificates((current) => [
      ...current.filter((item) => /^\d+$/.test(String(item.id))),
      saved,
    ]);
    return saved;
  };

  // Eén land (en eventueel een vestiging) toevoegen. Staat het land er al,
  // dan voegen we het niet nog eens toe. We gebruiken "current" (de nieuwste
  // state), omdat er tijdens het importeren al rijen bij gekomen kunnen zijn.
  // ensureCountry/ensureLocation maken het alleen aan als het nog niet bestaat.
  const handleImportLocation = async ({ country, location }) => {
    const savedCountry = await tryDatabase(() => ensureCountry(country));
    const importedCountry = savedCountry ?? { code: country.code, name: country.name };
    addCountryToState(importedCountry);
    if (!location) return { country: importedCountry, location: null };

    let savedLocation;
    try {
      savedLocation = savedCountry
        ? await tryDatabase(() => ensureLocation({ name: location, countryId: savedCountry.id }))
        : null;
    } catch (error) {
      error.importedCountry = importedCountry;
      throw error;
    }
    const importedLocation = {
      id: savedLocation?.id ?? localLocationId(country.name, location),
      name: location,
      country: country.name,
    };
    addLocationToState(importedLocation);
    return { country: importedCountry, location: importedLocation };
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

  // ---------- Importeren: per soort wat de importpagina nodig heeft ----------
  // context = wat het portaal al kent (om te controleren en dubbelen te vinden),
  // onImportRow = de functie die één rij opslaat. Gebruikt door de losse
  // importpagina's én door Algemeen importeren (/importeren).
  const importSetups = {
    employees: {
      context: { employees, jobRoles, skills, countries, locations },
      onImportRow: handleImportEmployee,
    },
    roles: {
      context: { jobRoles, skills },
      onImportRow: handleImportRole,
    },
    skills: {
      context: { skills, categories: skillCategories },
      onImportRow: handleImportSkill,
    },
    certificates: {
      // Voorbeeldcertificaten tellen niet mee bij "Bestaat al".
      context: { certificates: usesExampleCertificates ? [] : certificates, categories: certificateCategories },
      onImportRow: handleImportCertificate,
    },
    locations: {
      context: { countries, locations },
      onImportRow: handleImportLocation,
      notice: locationsInDatabase ? "" : "Landen en vestigingen staan nog niet in de database: na verversen zijn ze weg.",
    },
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
    const invitation = portalRegistry.invitations.find(
      (item) => item.email.toLowerCase() === user.email.toLowerCase()
    );
    if (invitation?.id) await deletePortalInvitation(invitation.id);
    savePortalRegistry(registry);
    startPortalSession(user);
  };

  const handleInviteUser = async (details) => {
    const nextRegistry = invitePortalUser(portalRegistry, currentUser, details);
    const savedInvitation = await createPortalInvitation(details);
    const invitations = nextRegistry.invitations.map((item) =>
      item.email.toLowerCase() === savedInvitation.email.toLowerCase() ? savedInvitation : item
    );
    savePortalRegistry({ ...nextRegistry, invitations });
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
              element={<Dashboard currentUser={currentUser} employees={employees} employeesStatus={employeesStatus} />}
            />
            <Route
              path="/medewerkers"
              element={
                <Employees
                  key="with-role"
                  employees={employees}
                  jobRoles={jobRoles}
                  status={employeesStatus}
                  onAddEmployee={() => navigate("/medewerkers/toevoegen")}
                  onImportEmployees={() => navigate("/medewerkers/importeren")}
                  onSelectEmployee={(employeeId) => navigate(`/medewerkers/${employeeId}`)}
                />
              }
            />
            <Route
              path="/medewerkers/zonder-rol"
              element={
                <Employees
                  key="without-role"
                  employees={employees}
                  jobRoles={jobRoles}
                  status={employeesStatus}
                  withoutRole
                  onSelectEmployee={(employeeId) => navigate(`/medewerkers/${employeeId}`, { state: { fromWithoutRole: true } })}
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
              path="/importeren"
              element={<ImportAll setups={importSetups} onFinish={() => navigate("/medewerkers")} />}
            />
            <Route
              path="/medewerkers/importeren"
              element={
                <ImportData
                  // key: elke soort is een eigen pagina. Zonder key gebruikt React
                  // hetzelfde component opnieuw en blijft de vorige import staan.
                  key="employees"
                  type="employees"
                  {...importSetups.employees}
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
                  certificates={certificates}
                  certificatesUnavailable={usesExampleCertificates}
                  onSaveAward={handleSaveCertificateAward}
                  jobRoles={jobRoles}
                  countries={countries}
                  locations={locations}
                  onBack={() => navigate(routeState?.fromWithoutRole ? "/medewerkers/zonder-rol" : "/medewerkers")}
                  onUpdate={handleUpdateEmployee}
                  onDelete={handleDeleteEmployee}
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
                  // key: elke soort is een eigen pagina. Zonder key gebruikt React
                  // hetzelfde component opnieuw en blijft de vorige import staan.
                  key="roles"
                  type="roles"
                  {...importSetups.roles}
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
                  certificates={certificates}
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
                  // key: elke soort is een eigen pagina. Zonder key gebruikt React
                  // hetzelfde component opnieuw en blijft de vorige import staan.
                  key="skills"
                  type="skills"
                  {...importSetups.skills}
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
                  onInviteUser={handleInviteUser}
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
                  inDatabase={locationsInDatabase}
                  onImport={() => navigate("/instellingen/landen-en-vestigingen/importeren")}
                  onBack={() => navigate("/instellingen")}
                />
              }
            />
            <Route
              path="/instellingen/landen-en-vestigingen/importeren"
              element={
                <ImportData
                  // key: elke soort is een eigen pagina. Zonder key gebruikt React
                  // hetzelfde component opnieuw en blijft de vorige import staan.
                  key="locations"
                  type="locations"
                  {...importSetups.locations}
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
