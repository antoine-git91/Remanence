// Sauvegarde de la bibliothèque dans un fichier, et restauration.
import { fetchJson } from "../../js/data/api.js";
import { loadWorks } from "../liste/library.js";
import { notify } from "../../ui/messages.js";

const CHUNK = 40;
const input = document.getElementById("backup-input");

async function download() {
  const data = await fetchJson("/api/export");
  const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `remanence-${data.exportedAt.slice(0, 10)}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  notify(`Sauvegarde créée : ${data.works.length} œuvres`);
}

async function restore(file) {
  const data = JSON.parse(await file.text());
  if (data?.app !== "remanence" || !Array.isArray(data.works)) throw new Error("Ce fichier n'est pas une sauvegarde Rémanence");
  let added = 0;
  // Les œuvres d'abord : impressions et messages s'y rattachent.
  for (const table of ["works", "reflections", "coach_messages", "dismissed"]) {
    const rows = data[table] || [];
    for (let i = 0; i < rows.length; i += CHUNK) {
      const result = await fetchJson("/api/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ table, rows: rows.slice(i, i + CHUNK) }),
      });
      if (table === "works") added += result.added;
    }
  }
  await loadWorks();
  notify(added ? `Restauration : ${added} œuvre(s) ajoutée(s)` : "Restauration : rien ne manquait");
}

input.addEventListener("change", async () => {
  const file = input.files?.[0];
  if (!file) return;
  try {
    await restore(file);
  } catch (err) {
    notify(err instanceof SyntaxError ? "Fichier illisible" : err.message, true);
  }
  input.value = "";
});

export function renderBackup(container) {
  const section = document.createElement("section");
  section.className = "settings-card";
  section.innerHTML = `
    <h3>Mes données</h3>
    <p class="muted">Le fichier contient tes œuvres, impressions et discussions. La restauration ajoute ce qui manque, sans rien effacer.</p>
    <div class="row">
      <button type="button" class="btn btn--primary">Sauvegarder</button>
      <button type="button" class="btn">Restaurer</button>
    </div>`;
  const [save, load] = section.querySelectorAll("button");
  save.addEventListener("click", async () => {
    save.disabled = true;
    try {
      await download();
    } catch (err) {
      notify(err.message, true);
    }
    save.disabled = false;
  });
  load.addEventListener("click", () => input.click());
  container.appendChild(section);
}
