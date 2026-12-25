import { useEffect, useState } from "react";
import AdminLogin from "./AdminLogin";
import FlagsPanel from "./FlagsPanel";
import "./admin.css";

/**
 * The flags page. It has its own sign in and none of the dashboard's code, so no feature flag can hide it.
 * The session brings the list of flags with it.
 *
 * @param {{ client: ReturnType<typeof import("./adminClient").createAdminClient>, name: string }} props
 */
export default function AdminApp({ client, name }) {
  const [session, setSession] = useState({ status: "loading" });

  useEffect(() => client.onSession(setSession), [client]);

  useEffect(() => {
    document.title = `${name} admin`;
  }, [name]);

  // The address follows the session, so a bookmark of either page works
  useEffect(() => {
    if (session.status === "loading") return;
    const path = session.status === "signedOut" ? "/admin/login" : "/admin";
    if (window.location.pathname !== path) window.history.replaceState(null, "", path);
  }, [session.status]);

  if (session.status === "loading")
    return (
      <div className="fa-page">
        <p role="status">Loading...</p>
      </div>
    );
  if (session.status === "signedOut") return <AdminLogin name={name} onSignIn={client.signIn} notice={session.error} />;

  return (
    <div className="fa-page">
      <header className="fa-header">
        <div>
          <h1>{name} admin</h1>
          <p className="fa-muted">{session.email}</p>
        </div>
        <button type="button" className="fa-button" onClick={() => client.signOut()}>
          Sign out
        </button>
      </header>
      <FlagsPanel client={client} flags={session.flags} />
    </div>
  );
}
