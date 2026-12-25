import { useState } from "react";

/** @param {{ name: string, onSignIn: (email: string, password: string) => Promise<unknown>, notice?: string }} props */
export default function AdminLogin({ name, onSignIn, notice = "" }) {
  const [error, setError] = useState(notice);
  const [isBusy, setIsBusy] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError("");
    setIsBusy(true);
    try {
      await onSignIn(String(form.get("email")).trim(), String(form.get("password")));
    } catch (caught) {
      // The server words its own refusals. Without a status it was not reached.
      setError(caught.status ? caught.message : "Could not reach the server. Check your connection.");
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <main className="fa-page fa-login">
      <h1>{name} admin</h1>
      <p className="fa-muted">Sign in to manage feature flags.</p>
      <form onSubmit={handleSubmit}>
        <label htmlFor="fa-email">Email</label>
        <input id="fa-email" name="email" type="email" autoComplete="username" required />
        <label htmlFor="fa-password">Password</label>
        <input id="fa-password" name="password" type="password" autoComplete="current-password" required />
        {error && (
          <p role="alert" className="fa-error">
            {error}
          </p>
        )}
        <button type="submit" className="fa-button fa-primary" disabled={isBusy}>
          {isBusy ? "Signing in..." : "Sign in"}
        </button>
      </form>
      <a href="/">Back to {name}</a>
    </main>
  );
}
