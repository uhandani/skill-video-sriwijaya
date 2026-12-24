import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/jersey-20/latin-400.css";
import "@fontsource/silkscreen/latin-400.css";
import App from "./App";
import "./gaya.css";
import "./game/gaya-game.css";
import { uriSprit } from "./game/sprit";

for (const [k, n] of [["--api-a", "api"], ["--api-b", "api-2"]] as const) document.documentElement.style.setProperty(k, uriSprit(n));

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
