import accessRoles from "../data/accessRoles.js";

export const getAccessRole = (roleId) => accessRoles.find(({ id }) => id === roleId);
export const normalizePortalEmail = (email) => email.trim().toLowerCase();
export const isPortalEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

export function getAssignableAccessRoles(currentUser) {
  const myRole = getAccessRole(currentUser?.accessRoleId);
  if (!myRole?.rights.settings) return [];

  return accessRoles.filter((role) => role.rank < myRole.rank);
}

export function getPortalUserChangeBlockReason(currentUser, targetUser) {
  if (!targetUser) return "Deze gebruiker bestaat niet meer.";
  if (currentUser?.id === targetUser.id) return "Je kunt je eigen account hier niet wijzigen.";

  const targetRole = getAccessRole(targetUser.accessRoleId);
  if (!targetRole) return "Onbekende toegangsrol.";

  const assignableRoles = getAssignableAccessRoles(currentUser);
  if (!assignableRoles.length) return "Je hebt geen rechten om toegang te beheren.";
  if (!assignableRoles.includes(targetRole)) return "Je kunt alleen gebruikers met een lagere rol wijzigen.";

  return null;
}
