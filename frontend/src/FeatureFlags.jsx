import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { api } from "./api";

const RELOAD_MS = 30000;
const FeatureFlagContext = createContext({ isEnabled: () => true });

/** Reads the flags from the backend at the start and every 30 seconds. The list is in backend/app/feature_flags.py. */
export function FeatureFlagProvider({ children }) {
  const [flags, setFlags] = useState({});

  useEffect(() => {
    // When the server cannot be reached, the last known flags stay
    const load = () => api.getFeatureFlags().then(setFlags, () => {});
    load();
    const id = setInterval(load, RELOAD_MS);
    return () => clearInterval(id);
  }, []);

  const value = useMemo(() => ({ isEnabled: (key) => flags[key] !== false }), [flags]);
  return <FeatureFlagContext.Provider value={value}>{children}</FeatureFlagContext.Provider>;
}

export const useFeatureFlags = () => useContext(FeatureFlagContext);

/** What a page shows while its feature is off. */
export function PageOff({ children }) {
  return (
    <main className="max-w-xl mx-auto mt-20 p-8 bg-white rounded shadow-sm border border-rzp-border">
      <h2 className="text-xl font-bold text-rzp-navy mb-2">This page is off for now</h2>
      <p className="text-gray-600">{children}</p>
    </main>
  );
}
