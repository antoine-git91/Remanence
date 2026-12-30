import { MOVE, STEP, between, figure, still } from "./figures.js";

// La caméra, le livre, le crayon, puis le R ; le formulaire reste utilisable pendant ce temps.
const logo = document.getElementById("logo");
const sequence = ["camera", "livre", "crayon", "r"];
if (!still()) {
  figure(logo, sequence[0]);
  let start;
  const play = (now) => {
    start ??= now;
    const i = Math.min(sequence.length - 1, Math.floor((now - start) / STEP));
    between(logo, sequence[Math.max(0, i - 1)], sequence[i], Math.min(1, (now - start - i * STEP) / MOVE));
    if (now - start < STEP * (sequence.length - 1) + MOVE + 50) requestAnimationFrame(play);
  };
  requestAnimationFrame(play);
}

const form = document.getElementById("form-login");
const error = document.getElementById("login-error");
const password = document.getElementById("login-password");
const button = form.querySelector('[type="submit"]');

document.getElementById("login-show").addEventListener("change", (e) => {
  password.type = e.target.checked ? "text" : "password";
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  error.textContent = "";
  button.disabled = true;
  try {
    const response = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: document.getElementById("login-name").value, password: password.value }),
    });
    if (response.ok) {
      try {
        sessionStorage.setItem("remanence-login", "1");
      } catch {}
      const coach = new URLSearchParams(location.search).get("coach");
      return location.replace(coach ? `/?coach=${encodeURIComponent(coach)}` : "/");
    }
    error.textContent = (await response.json().catch(() => ({}))).error || "Connexion impossible";
  } catch {
    error.textContent = "Pas de réseau ?";
  }
  button.disabled = false;
});
