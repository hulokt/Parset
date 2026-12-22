import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "../index.css";
import "../styles/tokens.css";
import "../styles/mobile-fixes.css";
import "../styles/studyWorkspace.css";
import "../styles/system.css";
import "../styles/shell.css";

createRoot(document.getElementById("root")).render(<App />);
