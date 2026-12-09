import assert from "node:assert/strict";
import test from "node:test";
import initialPortalUsers from "../src/data/portalUsers.js";
import {
  authenticatePortalUser,
  invitePortalUser,
  readPortalRegistry,
  registerPortalUser,
  updatePortalUser,
  writePortalRegistry,
} from "../src/services/portalAccounts.js";
import {
  getAssignableAccessRoles,
  getPortalUserChangeBlockReason,
} from "../src/utils/portalAccess.js";

function createStorage() {
  const entries = new Map();
  return {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
    serialize: () => [...entries.values()].join("\n"),
  };
}

test("settings only let managers edit lower-ranked accounts and assign lower roles", () => {
  const registry = readPortalRegistry(createStorage());
  const owner = registry.portalUsers.find((user) => user.accessRoleId === "owner");
  const [admin, peer] = registry.portalUsers.filter((user) => user.accessRoleId === "admin");
  const editor = registry.portalUsers.find((user) => user.accessRoleId === "editor");
  const edit = { name: editor.name, email: editor.email, accessRoleId: "viewer" };

  assert.deepEqual(getAssignableAccessRoles(owner).map(({ id }) => id).sort(), ["admin", "editor", "viewer"]);
  assert.deepEqual(getAssignableAccessRoles(admin).map(({ id }) => id).sort(), ["editor", "viewer"]);
  assert.deepEqual(getAssignableAccessRoles(editor), []);
  assert.equal(getPortalUserChangeBlockReason(owner, admin), null);
  assert.equal(getPortalUserChangeBlockReason(admin, editor), null);
  assert.ok(getPortalUserChangeBlockReason(admin, admin));
  assert.ok(getPortalUserChangeBlockReason(admin, peer));
  assert.ok(getPortalUserChangeBlockReason(admin, owner));
  const updated = updatePortalUser(registry, admin, editor.id, edit);
  assert.equal(updated.portalUsers.find((user) => user.id === editor.id).accessRoleId, "viewer");
  assert.equal(editor.accessRoleId, "editor");

  for (const target of [admin, peer, owner]) {
    assert.throws(() => updatePortalUser(registry, admin, target.id, {
      ...edit,
      email: target.email,
    }));
  }
  assert.throws(() => updatePortalUser(registry, admin, editor.id, {
    ...edit,
    accessRoleId: "admin",
  }));
  assert.throws(() => invitePortalUser(registry, editor, {
    email: "persoon@example.com",
    accessRoleId: "viewer",
  }));
  assert.throws(() => invitePortalUser(registry, admin, {
    email: "persoon@example.com",
    accessRoleId: "owner",
  }));
});

test("invitations reject invalid or duplicate addresses", () => {
  const registry = readPortalRegistry(createStorage());
  const admin = registry.portalUsers.find((user) => user.accessRoleId === "admin");
  const occupiedAddresses = [registry.portalUsers[0].email, registry.invitations[0].email];

  for (const email of ["ongeldig", ...occupiedAddresses.map((email) => `  ${email.toUpperCase()}  `)]) {
    assert.throws(() => invitePortalUser(registry, admin, { email, accessRoleId: "viewer" }));
  }
});

test("a saved invitation can be used once and the new account can log in after reload", async () => {
  const storage = createStorage();
  const registry = readPortalRegistry(storage);
  const admin = registry.portalUsers.find((user) => user.accessRoleId === "admin");
  const email = "testgebruiker@example.com";
  const password = "Voorbeeld-voor-de-regressietest";

  const invited = invitePortalUser(registry, admin, {
    email: `  ${email.toUpperCase()}  `,
    accessRoleId: "viewer",
  });
  writePortalRegistry(invited, storage);
  const reloaded = readPortalRegistry(storage);
  assert.deepEqual(reloaded.invitations.find((item) => item.email === email), {
    email,
    accessRoleId: "viewer",
  });

  const registration = { name: "Testgebruiker", email, password };
  const { registry: registered, user } = await registerPortalUser(reloaded, registration);
  assert.equal(user.accessRoleId, "viewer");
  assert.equal(registered.invitations.some((item) => item.email === email), false);
  await assert.rejects(() => registerPortalUser(registered, registration));
  writePortalRegistry(registered, storage);

  const saved = readPortalRegistry(storage);
  const signedIn = await authenticatePortalUser(saved, { email: email.toUpperCase(), password });
  assert.equal(signedIn?.id, user.id);
  assert.equal(signedIn.accessRoleId, "viewer");
  assert.equal(await authenticatePortalUser(saved, { email, password: "ander-wachtwoord" }), null);
  for (const cleartext of [password, ...initialPortalUsers.map((item) => item.password)]) {
    assert.equal(storage.serialize().includes(JSON.stringify(cleartext)), false);
  }
});

test("a saved demo account edit changes sign-in email and keeps the original password", async () => {
  const storage = createStorage();
  const registry = readPortalRegistry(storage);
  const owner = registry.portalUsers.find((user) => user.accessRoleId === "owner");
  const editor = registry.portalUsers.find((user) => user.accessRoleId === "editor");
  const { password } = initialPortalUsers.find((user) => user.id === editor.id);
  const email = "aangepast@example.com";
  const name = "Aangepaste Naam";

  for (const occupiedEmail of [owner.email, registry.invitations[0].email]) {
    assert.throws(() => updatePortalUser(registry, owner, editor.id, {
      name,
      email: occupiedEmail.toUpperCase(),
      accessRoleId: "admin",
    }));
  }

  const updated = updatePortalUser(registry, owner, editor.id, {
    name: `  ${name}  `,
    email: `  ${email.toUpperCase()}  `,
    accessRoleId: "admin",
  });
  writePortalRegistry(updated, storage);

  const saved = readPortalRegistry(storage);
  assert.equal(await authenticatePortalUser(saved, { email: editor.email, password }), null);
  const signedIn = await authenticatePortalUser(saved, { email, password });
  assert.equal(signedIn?.id, editor.id);
  assert.equal(signedIn.name, name);
  assert.equal(signedIn.accessRoleId, "admin");
});
