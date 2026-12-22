import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";
import "./studio.css";
import "./redesign.css";
import LanguageProvider from "./i18n/LanguageProvider";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <LanguageProvider>
      <App />
    </LanguageProvider>
  </StrictMode>,
);

void import("./lib/metrics")
  .then(({ startMetrics }) => startMetrics())
  .catch(() => {});
