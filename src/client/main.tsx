import { MotionConfig } from "motion/react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";
import { useResolvedReducedMotion } from "./settings/store.js";
import DisabledHints from "./ui/DisabledHints.js";
import NotFound from "./ui/NotFound.js";

const root = document.getElementById("root");

if (!root) {
  throw new Error("Missing root element");
}

function ClientApp() {
  const reducedMotion = useResolvedReducedMotion();
  return (
    <MotionConfig reducedMotion={reducedMotion ? "always" : "never"}>
      {window.location.pathname === "/" ||
      window.location.pathname === "/index.html" ||
      /^\/rooms\/[^/]+$/.test(window.location.pathname) ? (
        <App />
      ) : (
        <NotFound />
      )}
      <DisabledHints />
    </MotionConfig>
  );
}

// A release removes the files of the one before. A page opened earlier misses them,
// so it starts over; not twice a minute, or a file that is gone for good would loop.
window.addEventListener("vite:preloadError", () => {
  const last = Number(sessionStorage.getItem("gotour.restarted"));
  if (Date.now() - last < 60_000) return;
  sessionStorage.setItem("gotour.restarted", String(Date.now()));
  window.location.reload();
});

createRoot(root).render(
  <StrictMode>
    <ClientApp />
  </StrictMode>,
);
