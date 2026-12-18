export function hasEmployeeRole(employee) {
  return Array.isArray(employee.roleIds)
    ? employee.roleIds.length > 0
    : Boolean(employee.role?.trim());
}

export function getEmployeeDirectoryStats(employees) {
  const withRole = employees.filter(hasEmployeeRole);
  const roleKeys = withRole.flatMap((employee) => employee.roleIds
    ? employee.roleIds.map((id) => `id:${id}`)
    : [`name:${employee.role.trim()}`]);

  return {
    employeeCount: withRole.length,
    roleCount: new Set(roleKeys).size,
    countryCount: new Set(withRole.map((employee) => employee.country).filter(Boolean)).size,
  };
}

function normalizeSearch(value) {
  return String(value ?? "").toLocaleLowerCase("nl").normalize("NFD").replace(/\p{M}/gu, "");
}

export function filterEmployees(employees, query) {
  const terms = normalizeSearch(query).trim().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return employees;

  return employees.filter((employee) => {
    const fields = [
      employee.name,
      employee.id,
      employee.role,
      employee.email,
      employee.country,
      employee.location,
    ].map(normalizeSearch);

    return terms.every((term) => fields.some((field) => field.includes(term)));
  });
}
