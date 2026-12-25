import { useEffect, useState } from "react";

const matches = (flag, query) => `${flag.label} ${flag.key} ${flag.description} ${flag.group}`.toLowerCase().includes(query.trim().toLowerCase());

/** Lists every flag of the registry by group. A new entry in the registry shows up here without a change. */
export default function FlagsPanel({ client, flags }) {
  const [values, setValues] = useState(null);
  const [query, setQuery] = useState("");
  const [asking, setAsking] = useState(null); // the key of the flag that waits for a yes, or "reset"
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState({ kind: "", text: "" });

  useEffect(
    () => client.onFlags(setValues, () => setMessage({ kind: "error", text: "Could not load the flags. Reload the page to try again." })),
    [client],
  );

  const save = async (changes, done) => {
    setAsking(null);
    setIsSaving(true);
    setMessage({ kind: "", text: "" });
    try {
      await client.saveFlags(changes);
      setMessage({ kind: "ok", text: done });
    } catch (error) {
      console.error("[Admin] Could not save the flags:", error);
      setMessage({ kind: "error", text: "Not saved. Check your connection and that your account is still an admin." });
    } finally {
      setIsSaving(false);
    }
  };

  const change = (flag) => save({ [flag.key]: !values[flag.key] }, `${flag.label} is now ${values[flag.key] ? "off" : "on"}.`);

  const status = (
    <p role={message.kind === "error" ? "alert" : "status"} className={message.kind === "error" ? "fa-error" : "fa-status"}>
      {message.text}
    </p>
  );

  if (!values) return <main>{message.text ? status : <p role="status">Loading the flags...</p>}</main>;

  const changed = flags.filter((flag) => values[flag.key] !== flag.default);
  const shown = flags.filter((flag) => matches(flag, query));
  const groups = [...new Set(shown.map((flag) => flag.group))];

  return (
    <main>
      <h2>Feature flags</h2>
      <p className="fa-muted">A change counts at once on the server, and on open pages within 30 seconds. Turning a feature off keeps its data.</p>
      <div className="fa-tools">
        <input type="search" aria-label="Search flags" placeholder="Search flags" value={query} onChange={(event) => setQuery(event.target.value)} />
        <span className="fa-muted">{changed.length === 0 ? "All at their defaults" : `${changed.length} changed from the default`}</span>
        <button type="button" className="fa-button" disabled={changed.length === 0 || isSaving} onClick={() => setAsking("reset")}>
          Reset all
        </button>
      </div>
      {asking === "reset" && (
        <Question
          text={`This sets ${changed.map((flag) => flag.label).join(", ")} back to the default.`}
          onYes={() => save(Object.fromEntries(changed.map((flag) => [flag.key, flag.default])), "All flags are at their defaults.")}
          onNo={() => setAsking(null)}
        />
      )}
      {status}
      {shown.length === 0 && <p>No flag matches this search.</p>}
      {groups.map((group) => (
        <section key={group} aria-label={group}>
          <h3>{group}</h3>
          <ul className="fa-list">
            {shown
              .filter((flag) => flag.group === group)
              .map((flag) => (
                <li key={flag.key}>
                  <div className="fa-row">
                    <div>
                      <strong id={`fa-${flag.key}`}>{flag.label}</strong>
                      {values[flag.key] !== flag.default && <span className="fa-tag">changed</span>}
                      <p id={`fa-${flag.key}-about`} className="fa-muted">
                        {flag.description}
                      </p>
                      <code>{flag.key}</code>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      className="fa-switch"
                      aria-checked={values[flag.key]}
                      aria-labelledby={`fa-${flag.key}`}
                      aria-describedby={`fa-${flag.key}-about`}
                      disabled={isSaving}
                      onClick={() => (flag.confirm ? setAsking(flag.key) : change(flag))}
                    >
                      <span aria-hidden="true">{values[flag.key] ? "On" : "Off"}</span>
                    </button>
                  </div>
                  {asking === flag.key && <Question text={flag.confirm} onYes={() => change(flag)} onNo={() => setAsking(null)} />}
                </li>
              ))}
          </ul>
        </section>
      ))}
    </main>
  );
}

function Question({ text, onYes, onNo }) {
  return (
    <div className="fa-question" role="group" aria-label="Confirm this change">
      <p>{text}</p>
      <button type="button" className="fa-button fa-primary" autoFocus onClick={onYes}>
        Change it
      </button>
      <button type="button" className="fa-button" onClick={onNo}>
        Cancel
      </button>
    </div>
  );
}
