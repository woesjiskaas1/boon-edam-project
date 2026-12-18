import initialPortalUsers, { invitations as initialInvitations } from "../data/portalUsers.js";
import {
  getAccessRole,
  getAssignableAccessRoles,
  getPortalUserChangeBlockReason,
  isPortalEmail,
  normalizePortalEmail,
} from "../utils/portalAccess.js";

const registryKey = "boon-edam.portal-registry";
const encoder = new TextEncoder();
export const minPortalPasswordLength = 8;

export function getPortalProfile({ id, name, email, accessRoleId }) {
  return { id, name, email, accessRoleId };
}

const initialRegistry = {
  portalUsers: initialPortalUsers.map(getPortalProfile),
  invitations: initialInvitations,
};

export function readPortalRegistry(storage) {
  try {
    const activeStorage = storage ?? window.localStorage;
    const raw = activeStorage.getItem(registryKey) ?? (!storage ? window.sessionStorage.getItem(registryKey) : null);
    const saved = JSON.parse(raw);
    if (
      Array.isArray(saved?.portalUsers) && saved.portalUsers.length > 0 &&
      Array.isArray(saved.invitations) &&
      saved.portalUsers.every((user) => Number.isInteger(user?.id) && typeof user.name === "string" &&
        typeof user.email === "string" && getAccessRole(user.accessRoleId)) &&
      saved.invitations.every((invitation) => typeof invitation?.email === "string" && getAccessRole(invitation.accessRoleId))
    ) {
      if (!storage) {
        window.localStorage.setItem(registryKey, JSON.stringify(saved));
        window.sessionStorage.removeItem(registryKey);
      }
      return saved;
    }
  } catch {
    // Bij geblokkeerde of ongeldige opslag gebruiken we de oorspronkelijke demoaccounts.
  }
  return initialRegistry;
}

export function writePortalRegistry(registry, storage) {
  try {
    if (storage) {
      storage.setItem(registryKey, JSON.stringify(registry));
      return;
    }
    window.localStorage.setItem(registryKey, JSON.stringify(registry));
    window.sessionStorage.removeItem(registryKey);
  } catch {
    try {
      if (!storage) window.sessionStorage.setItem(registryKey, JSON.stringify(registry));
    } catch {
      // Keep the in-memory registry available when browser storage is blocked.
    }
  }
}

function validateAccountEmail(portalUsers, email, userId) {
  if (!isPortalEmail(email)) throw new Error("Vul een geldig e-mailadres in.");
  if (portalUsers.some((user) => user.id !== userId && normalizePortalEmail(user.email) === email)) {
    throw new Error("Er is al een account met dit e-mailadres.");
  }
}

function findInvitation(invitations, email) {
  return invitations.find((invitation) => normalizePortalEmail(invitation.email) === email);
}

function validateAssignableRole(currentUser, accessRoleId) {
  const roles = getAssignableAccessRoles(currentUser);
  if (!roles.length) throw new Error("Je hebt geen rechten om toegang te beheren.");
  if (!roles.some(({ id }) => id === accessRoleId)) throw new Error("Kies een lagere toegangsrol.");
}

export function invitePortalUser(registry, currentUser, { email, accessRoleId }) {
  validateAssignableRole(currentUser, accessRoleId);
  const address = normalizePortalEmail(email);
  validateAccountEmail(registry.portalUsers, address);
  if (findInvitation(registry.invitations, address)) throw new Error("Dit e-mailadres is al uitgenodigd.");

  return { ...registry, invitations: [...registry.invitations, { email: address, accessRoleId }] };
}

export function updatePortalUser(registry, currentUser, userId, { name, email, accessRoleId }) {
  const targetUser = registry.portalUsers.find((user) => user.id === userId);
  const blockReason = getPortalUserChangeBlockReason(currentUser, targetUser);
  if (blockReason) throw new Error(blockReason);
  validateAssignableRole(currentUser, accessRoleId);

  const displayName = name.trim();
  const address = normalizePortalEmail(email);
  if (!displayName) throw new Error("Vul een naam in.");
  validateAccountEmail(registry.portalUsers, address, userId);
  if (findInvitation(registry.invitations, address)) throw new Error("Dit e-mailadres is al uitgenodigd.");

  return {
    ...registry,
    portalUsers: registry.portalUsers.map((user) => user.id === userId
      ? { ...user, name: displayName, email: address, accessRoleId }
      : user),
  };
}

async function hashPassword(password, salt) {
  if (!globalThis.crypto?.subtle) throw new Error("Open het portaal via localhost of HTTPS om dit account te gebruiken.");

  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const hash = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 600_000 }, key, 256);
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function registerPortalUser(registry, { name, email, password }) {
  const address = normalizePortalEmail(email);
  const displayName = name.trim();
  if (!displayName) throw new Error("Vul je naam in.");
  validateAccountEmail(registry.portalUsers, address);
  const invitation = findInvitation(registry.invitations, address);
  if (!invitation) throw new Error("Dit e-mailadres is niet uitgenodigd.");
  if (password.length < minPortalPasswordLength) throw new Error(`Je wachtwoord moet minstens ${minPortalPasswordLength} tekens hebben.`);

  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const passwordHash = await hashPassword(password, salt);
  const user = {
    id: Math.max(...registry.portalUsers.map(({ id }) => id)) + 1,
    name: displayName,
    email: address,
    accessRoleId: invitation.accessRoleId,
  };

  return {
    user,
    registry: {
      portalUsers: [...registry.portalUsers, { ...user, credential: { salt: Array.from(salt), passwordHash } }],
      invitations: registry.invitations.filter((item) => item !== invitation),
    },
  };
}

export async function authenticatePortalUser(registry, { email, password }) {
  const address = normalizePortalEmail(email);
  const user = registry.portalUsers.find((item) => normalizePortalEmail(item.email) === address);
  if (!user) return null;

  const demoUser = initialPortalUsers.find(({ id }) => id === user.id);
  if (demoUser) return demoUser.password === password ? getPortalProfile(user) : null;
  if (!user.credential) return null;

  const { salt, passwordHash } = user.credential;
  return await hashPassword(password, Uint8Array.from(salt)) === passwordHash ? getPortalProfile(user) : null;
}
