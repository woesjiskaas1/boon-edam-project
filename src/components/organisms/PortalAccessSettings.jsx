import { useState } from "react";
import Button from "../atoms/Button";
import AccessRoleCard from "../molecules/AccessRoleCard";
import PortalUserDialog from "./PortalUserDialog";
import { getAssignableAccessRoles, getPortalUserChangeBlockReason } from "../../utils/portalAccess";

export default function PortalAccessSettings({
  currentUser,
  portalUsers,
  invitations,
  accessRoles,
  permissions,
  onInviteUser,
  onUpdateUser,
}) {
  const [dialog, setDialog] = useState(null);
  const [status, setStatus] = useState("");
  const assignableRoles = getAssignableAccessRoles(currentUser);
  const getRoleName = (roleId) => accessRoles.find((role) => role.id === roleId)?.name ?? "Onbekend";

  const openDialog = (user) => {
    setStatus("");
    setDialog({ user });
  };

  const handleSave = async (values) => {
    if (dialog.user) {
      await onUpdateUser(dialog.user.id, values);
      setStatus("Portaalgebruiker gewijzigd.");
    } else {
      await onInviteUser(values);
      setStatus("Uitnodiging toegevoegd.");
    }
  };

  return (
    <>
      <div className="content-card settings-section">
        <div className="settings-section-header">
          <div>
            <h2>Portaalgebruikers</h2>
            <p>Bepaal wie het portaal mag gebruiken en wat diegene mag doen.</p>
          </div>

          {assignableRoles.length > 0 && (
            <Button variant="primary" aria-haspopup="dialog" onClick={() => openDialog(null)}>
              + Gebruiker uitnodigen
            </Button>
          )}
        </div>
        <p className="portal-user-status" role="status">{status}</p>

        <div className="employees-table-container">
          <table className="employees-table">
            <thead>
              <tr>
                <th>Naam</th>
                <th>E-mailadres</th>
                <th>Toegangsrol</th>
                <th>Acties</th>
              </tr>
            </thead>

            <tbody>
              {portalUsers.map((user) => {
                const blockReason = getPortalUserChangeBlockReason(currentUser, user);
                const isCurrentUser = user.id === currentUser.id;

                return (
                  <tr key={user.id}>
                    <td>
                      {user.name}
                      {isCurrentUser && <span className="you-badge">jij</span>}
                    </td>
                    <td>{user.email}</td>
                    <td>
                      <span className="employee-role">
                        {getRoleName(user.accessRoleId)}
                      </span>
                    </td>
                    <td>
                      <Button
                        variant="secondary"
                        aria-haspopup="dialog"
                        aria-label={`${user.name} wijzigen`}
                        disabled={blockReason !== null}
                        onClick={() => openDialog(user)}
                      >
                        Wijzigen
                      </Button>
                      {blockReason && (
                        <span className="action-note">{blockReason}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {assignableRoles.length > 0 && (
          <div className="portal-invitations">
            <h3>Openstaande uitnodigingen</h3>
            {invitations.length > 0 ? (
              <ul className="portal-invitation-list">
                {invitations.map(({ email, accessRoleId }) => (
                  <li key={email}>
                    <span>{email}</span>
                    <span className="employee-role">{getRoleName(accessRoleId)}</span>
                  </li>
                ))}
              </ul>
            ) : <p>Geen openstaande uitnodigingen.</p>}
          </div>
        )}
      </div>

      <div className="content-card settings-section">
        <h2>Toegangsrollen</h2>
        <p>Dit mag elke rol in het portaal.</p>

        <div className="access-role-grid">
          {accessRoles.map((role) => (
            <AccessRoleCard key={role.id} role={role} permissions={permissions} />
          ))}
        </div>
      </div>

      {dialog && (
        <PortalUserDialog
          user={dialog.user}
          roles={assignableRoles}
          onSave={handleSave}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
}
