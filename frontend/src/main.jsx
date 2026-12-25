import React, { lazy, Suspense } from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import { FeatureFlagProvider } from "./FeatureFlags.jsx";
import { isAdminPath } from "./admin/isAdminPath.js";
import "./index.css";

// The admin page is a separate app with its own sign in. The dashboard never downloads it.
const Admin = lazy(() => import("./admin/index.jsx"));

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    {isAdminPath(window.location.pathname) ? (
      <Suspense fallback={null}><Admin /></Suspense>
    ) : (
      <FeatureFlagProvider>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </FeatureFlagProvider>
    )}
  </React.StrictMode>
);
