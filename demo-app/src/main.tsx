import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { init } from "@crashlens/sdk-browser";
import App from "./App.tsx";
import "./styles.css";

const key = localStorage.getItem("crashlens.key");
if (key) init({ key, release: "demo@1.0.0" });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App activeKey={key} />
  </StrictMode>,
);
