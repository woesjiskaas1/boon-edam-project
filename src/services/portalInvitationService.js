const API_URL = "/api/invitations";

async function readResponse(response, fallbackMessage) {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body.error || fallbackMessage);
  }
  return body;
}

export async function getPortalInvitations() {
  const response = await fetch(API_URL);
  return readResponse(response, "Uitnodigingen konden niet worden opgehaald.");
}

export async function createPortalInvitation(invitation) {
  const response = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(invitation),
  });
  return readResponse(response, "Uitnodiging kon niet worden opgeslagen.");
}

export async function deletePortalInvitation(id) {
  const response = await fetch(`${API_URL}/${id}`, { method: "DELETE" });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || "Uitnodiging kon niet worden verwijderd.");
  }
}
