import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/main.scss";
import App from "./App.jsx";

const container = document.getElementById("root");

if (!container) {
  throw new Error("Không tìm thấy phần tử gốc #root trong index.html");
}

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>
);
