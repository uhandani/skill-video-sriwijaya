import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./gaya.css";
import "./game/gaya-game.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
