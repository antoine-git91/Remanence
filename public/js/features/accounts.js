// Comptes : le propriétaire en crée pour faire tester ; chacun a sa propre bibliothèque.
import { fetchJson } from "../api.js";
import { openPage } from "../pages.js";
import { logout } from "../session.js";
import { notify } from "../ui.js";
import { escapeHtml } from "../utils.js";

const send = (url, method, body) =>
  fetchJson(url, { method, headers: { "Content-Type": "application/json" }, body: body && JSON.stringify(body) });

// Le mot de passe n'est montré qu'une fois : il reste affiché tant que la page n'est pas rechargée.
let created = null;

function invitation({ name, password }) {
  return `Rémanence : ${location.origin}\nIdentifiant : ${name}\nMot de passe : ${password}`;
}

async function fill(section) {
  const me = await fetchJson("/api/me");
  if (!me.owner) return section.remove();
  const users = await fetchJson("/api/users");
  section.innerHTML = `
    <h3>Comptes</h3>
    <p class="muted">Chaque compte a sa propre bibliothèque : il ne voit pas la tienne.</p>
    ${created ? `<div class="invitation" role="status"><p><strong>À transmettre maintenant</strong>, le mot de passe ne sera plus affiché :</p>
      <pre>${escapeHtml(invitation(created))}</pre><button type="button" class="btn" data-copy>Copier</button></div>` : ""}
    <ul class="accounts">${users
      .map((u) => `<li><span>${escapeHtml(u.name)}</span>
        <button type="button" class="btn btn--ghost" data-renew="${escapeHtml(u.name)}">Nouveau mot de passe</button>
        <button type="button" class="btn btn--ghost" data-remove="${escapeHtml(u.id)}" data-name="${escapeHtml(u.name)}">Supprimer</button></li>`)
      .join("")}</ul>
    <form class="row">
      <input type="text" required minlength="2" maxlength="30" autocomplete="off" autocapitalize="none" placeholder="Identifiant, ex : marie" aria-label="Identifiant du nouveau compte" />
      <button type="submit" class="btn btn--primary">Créer le compte</button>
    </form>`;

  const run = async (action) => {
    try {
      await action();
      await fill(section);
    } catch (err) {
      notify(err.message, true);
    }
  };
  const create = (name) => run(async () => (created = await send("/api/users", "POST", { name })));

  section.querySelector("form").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = section.querySelector("input").value.trim().toLowerCase();
    // Le même identifiant remplacerait le mot de passe d'un compte existant.
    if (users.some((u) => u.name === name)) return notify("Ce compte existe déjà", true);
    create(name);
  });
  for (const button of section.querySelectorAll("[data-renew]")) {
    button.addEventListener("click", () => {
      if (confirm(`Changer le mot de passe de ${button.dataset.renew} ? L'ancien ne marchera plus.`)) create(button.dataset.renew);
    });
  }
  for (const button of section.querySelectorAll("[data-remove]")) {
    button.addEventListener("click", () => {
      if (!confirm(`Supprimer le compte ${button.dataset.name} et toute sa bibliothèque ? C'est définitif.`)) return;
      created = null;
      run(() => send(`/api/users?id=${encodeURIComponent(button.dataset.remove)}`, "DELETE"));
    });
  }
  section.querySelector("[data-copy]")?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(invitation(created));
      notify("Copié");
    } catch {
      notify("Copie impossible : sélectionne le texte", true);
    }
  });
}

// Le prénom sous l'icône du profil : on voit tout de suite dans quel compte on est.
fetchJson("/api/me")
  .then((me) => {
    if (!me?.name) return;
    document.getElementById("profile-name").textContent = me.name;
    document.getElementById("btn-profile").setAttribute("aria-label", `Profil de ${me.name}`);
  })
  .catch(() => {});

export function renderAccounts(container) {
  const section = document.createElement("section");
  section.className = "settings-card";
  container.appendChild(section);
  fill(section).catch(() => section.remove());
}

// En tête du profil : le compte ouvert et l'accès aux réglages.
export function accountBar() {
  const bar = document.createElement("div");
  bar.className = "account-bar";
  bar.innerHTML = `<p><span class="muted">Connecté en tant que</span> <strong></strong></p>
    <div class="row"><button type="button" id="btn-help" class="btn" aria-label="Aide" title="Aide"><svg class="ico" aria-hidden="true"><use href="#i-help"></use></svg></button>
    <button type="button" id="btn-settings" class="btn"><svg class="ico ico--lead" aria-hidden="true"><use href="#i-settings"></use></svg> Réglages</button></div>`;
  fetchJson("/api/me")
    .then((me) => (bar.querySelector("strong").textContent = me?.name || ""))
    .catch(() => {});
  bar.querySelector("#btn-help").addEventListener("click", () => document.getElementById("modal-help").showModal());
  bar.querySelector("#btn-settings").addEventListener("click", () => openPage("settings"));
  return bar;
}

export function logoutButton() {
  const button = Object.assign(document.createElement("button"), { type: "button", id: "btn-logout", className: "btn", textContent: "Se déconnecter" });
  // Confirmation : un toucher par erreur obligerait à retaper le mot de passe.
  button.addEventListener("click", () => {
    if (confirm("Se déconnecter de cet appareil ?")) logout().catch((err) => notify(err.message, true));
  });
  return button;
}
