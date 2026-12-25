import { BASE_URL } from "../config";

const TOKEN_KEY = "mandate-admin-token";

/**
 * Everything the admin page needs from the backend. The session is kept in sessionStorage, so it ends with the tab.
 * The list of flags comes from the backend too, so a new flag needs no change here.
 */
export function createAdminClient({ fetch = window.fetch.bind(window), storage = window.sessionStorage } = {}) {
  let onSession = () => {};
  let onFlags = () => {};

  async function request(path, { method = "GET", body } = {}) {
    const token = storage.getItem(TOKEN_KEY);
    const res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
      body: body && JSON.stringify(body),
    });
    if (res.ok) return res.json();
    const { detail } = await res.json().catch(() => ({}));
    const error = new Error(typeof detail === "string" ? detail : "The server refused the request.");
    error.status = res.status;
    if (res.status === 401 && token) signOut();
    throw error;
  }

  function signOut() {
    storage.removeItem(TOKEN_KEY);
    onSession({ status: "signedOut" });
  }

  async function loadSession() {
    if (!storage.getItem(TOKEN_KEY)) return onSession({ status: "signedOut" });
    try {
      const { email, flags } = await request("/admin/flags");
      onSession({ status: "admin", email, flags });
    } catch (error) {
      // An expired session already went to the sign in page
      if (error.status !== 401) onSession({ status: "signedOut", error: "Could not reach the server. Reload the page to try again." });
    }
  }

  return {
    onSession(next) {
      onSession = next;
      loadSession();
      return () => {
        onSession = () => {};
      };
    },
    async signIn(email, password) {
      const { token } = await request("/admin/login", { method: "POST", body: { email, password } });
      storage.setItem(TOKEN_KEY, token);
      await loadSession();
    },
    async signOut() {
      signOut();
    },
    onFlags(next, onError) {
      onFlags = next;
      request("/admin/flags").then(({ values }) => onFlags(values), onError);
      return () => {
        onFlags = () => {};
      };
    },
    async saveFlags(changes) {
      onFlags(await request("/admin/flags", { method: "PATCH", body: { changes } }));
    },
  };
}
