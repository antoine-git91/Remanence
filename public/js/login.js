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
      const coach = new URLSearchParams(location.search).get("coach");
      return location.replace(coach ? `/?coach=${encodeURIComponent(coach)}` : "/");
    }
    error.textContent = (await response.json().catch(() => ({}))).error || "Connexion impossible";
  } catch {
    error.textContent = "Pas de réseau ?";
  }
  button.disabled = false;
});
