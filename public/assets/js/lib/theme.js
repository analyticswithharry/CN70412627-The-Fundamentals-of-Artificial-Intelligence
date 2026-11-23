// Shared light/dark theme for every page.
const root = document.documentElement;
try {
  root.dataset.theme = localStorage.getItem("theme") || "";
} catch (e) {}
document.addEventListener("DOMContentLoaded", () => {
  const btn = document.getElementById("theme-btn");
  if (!btn) return;
  btn.addEventListener("click", () => {
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try {
      localStorage.setItem("theme", next);
    } catch (e) {}
  });
});
