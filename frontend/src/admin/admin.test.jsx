// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import AdminApp from "./AdminApp";
import { createAdminClient } from "./adminClient";
import { isAdminPath } from "./isAdminPath";

const FLAGS = [
  { key: "liveFeed", label: "Live feed", group: "Dashboard", default: true, description: "The feed." },
  { key: "retryExecution", label: "Sending retries", group: "Recovery", default: true, description: "Sends.", confirm: "No payment is retried." },
];

/** A small stand-in for the backend. */
function setup({ token } = {}) {
  const server = { values: { liveFeed: true, retryExecution: true }, valid: "good", down: false, calls: [] };
  const answer = (status, body) => ({ ok: status < 400, status, json: async () => body });
  const fetch = vi.fn(async (url, { method, headers, body }) => {
    const path = new URL(url).pathname;
    server.calls.push([method, path, headers.Authorization]);
    if (server.down) throw new TypeError("Failed to fetch");
    if (path === "/admin/login") {
      return JSON.parse(body).password === "right" ? answer(200, { token: "good" }) : answer(401, { detail: "Wrong email or password." });
    }
    if (headers.Authorization !== `Bearer ${server.valid}`) return answer(401, { detail: "Sign in as the admin." });
    if (method === "PATCH") Object.assign(server.values, JSON.parse(body).changes);
    return answer(200, method === "PATCH" ? { ...server.values } : { email: "admin@example.test", flags: FLAGS, values: { ...server.values } });
  });
  sessionStorage.clear();
  if (token) sessionStorage.setItem("mandate-admin-token", token);
  render(<AdminApp client={createAdminClient({ fetch })} name="Test" />);
  return server;
}

const toggle = (name) => screen.getByRole("switch", { name });
const isOn = (name) => toggle(name).getAttribute("aria-checked");
async function signIn(password) {
  fireEvent.change(await screen.findByLabelText("Email"), { target: { value: "admin@example.test" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: password } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
}

beforeEach(() => {
  window.history.replaceState(null, "", "/admin");
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("admin page", () => {
  it("takes only its own addresses", () => {
    expect(["/admin", "/admin/", "/admin/login"].every(isAdminPath)).toBe(true);
    expect(["/", "/administrator", "/checkout", "/x/admin"].some(isAdminPath)).toBe(false);
  });

  it("asks for a sign in, shows the words of the server, then lists the flags of the server", async () => {
    setup();
    await signIn("wrong");
    expect((await screen.findByRole("alert")).textContent).toBe("Wrong email or password.");
    expect(window.location.pathname).toBe("/admin/login");
    await signIn("right");
    expect(await screen.findByRole("switch", { name: "Live feed" })).toBeTruthy();
    expect(screen.getAllByRole("switch")).toHaveLength(FLAGS.length);
    expect(window.location.pathname).toBe("/admin");
  });

  it("saves a flag, and asks first when the flag says so", async () => {
    const server = setup({ token: "good" });
    await screen.findByRole("switch", { name: "Live feed" });
    fireEvent.click(toggle("Live feed"));
    await waitFor(() => expect(isOn("Live feed")).toBe("false"));
    expect(server.values).toEqual({ liveFeed: false, retryExecution: true });

    fireEvent.click(toggle("Sending retries"));
    expect(screen.getByText("No payment is retried.")).toBeTruthy();
    expect(server.values.retryExecution).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Change it" }));
    await waitFor(() => expect(isOn("Sending retries")).toBe("false"));
  });

  it("goes back to the sign in when the session has ended", async () => {
    const server = setup({ token: "good" });
    await screen.findByRole("switch", { name: "Live feed" });
    server.valid = "another";
    fireEvent.click(toggle("Live feed"));
    expect(await screen.findByLabelText("Password")).toBeTruthy();
    expect(sessionStorage.length).toBe(0);
    expect(server.values.liveFeed).toBe(true);
  });

  it("says so when the server cannot be reached", async () => {
    const server = setup();
    await screen.findByLabelText("Email");
    server.down = true;
    await signIn("right");
    expect((await screen.findByRole("alert")).textContent).toContain("Could not reach the server");
  });

  it("forgets the session on sign out", async () => {
    setup({ token: "good" });
    fireEvent.click(await screen.findByRole("button", { name: "Sign out" }));
    expect(await screen.findByLabelText("Email")).toBeTruthy();
    expect(sessionStorage.length).toBe(0);
  });
});
