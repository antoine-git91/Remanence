// Ajout par photo, une ou plusieurs œuvres, suivi dans un bandeau qui ne bloque pas l'app.
import { readJsonSafe, saveWork } from "../api.js";
import { cameraInput, uploadInput } from "../dom.js";
import { enrich } from "./enrich.js";
import { openAddModal } from "./form.js";
import { loadWorks } from "../library.js";
import { closePage } from "../pages.js";
import { state } from "../state.js";
import { notify } from "../ui.js";
import { escapeHtml, normalize, shrinkImage, statusLabel, replyText } from "../utils.js";

// --- Prise de photo & upload vers /api/gemini ---
const el = (id) => document.getElementById(id);
const detectedListEl = el("detected-list");
let detected = [];
const STATUSES = ["a_voir", "en_cours", "termine"];
const options = (first) => (first ? `<option value="">${first}</option>` : "") + STATUSES.map((s) => `<option value="${s}">${statusLabel(s)}</option>`).join("");
let busy = false;
let thumbUrl = "";
let action = null; // ce que fait le bouton principal du bandeau
let single = null; // œuvre unique en attente de vérification

// Affiche le bandeau dans un état donné ; tout ce qui n'est pas demandé est masqué.
function showBanner({ title, sub = "", spinner = false, progress, list = false, button, onButton, closable = false }) {
  el("import-banner").classList.remove("hidden");
  el("import-title").textContent = title;
  el("import-sub").textContent = sub;
  el("import-spinner").classList.toggle("hidden", !spinner);
  const bar = el("import-progress");
  bar.classList.toggle("hidden", progress === undefined);
  // Sans valeur, la barre est « indéterminée » (animation du navigateur).
  if (progress?.max) Object.assign(bar, progress);
  else bar.removeAttribute("value");
  el("import-body").classList.toggle("hidden", !list);
  el("import-toggle").classList.toggle("hidden", !list);
  el("import-toggle").textContent = "Réduire";
  el("import-toggle").setAttribute("aria-expanded", "true");
  el("import-action").classList.toggle("hidden", !button);
  el("import-action").textContent = button || "";
  action = onButton || null;
  el("import-close").classList.toggle("hidden", !closable);
}

function closeBanner() {
  el("import-banner").classList.add("hidden");
  single = null;
}

el("import-close").addEventListener("click", closeBanner);
el("import-action").addEventListener("click", () => action?.());
el("import-toggle").addEventListener("click", () => {
  const hidden = el("import-body").classList.toggle("hidden");
  el("import-toggle").textContent = hidden ? "Voir la liste" : "Réduire";
  el("import-toggle").setAttribute("aria-expanded", String(!hidden));
});
window.addEventListener("beforeunload", (e) => {
  if (busy) e.preventDefault();
});
document.addEventListener("work-added", (e) => {
  if (single && normalize(e.detail.title) === normalize(single.title)) closeBanner();
});

const PHOTO_PROMPT =
  "Identifie TOUTES les œuvres (livres, BD, films) lisibles sur cette image : chaque couverture, tranche ou boîtier compte, " +
  "et chaque tome d'une série est une entrée distincte. N'ajoute aucune œuvre qui n'est pas visible. " +
  "Ne remplis « publisher » et « isbn » que s'ils sont lisibles sur l'image. " +
  "Réponds UNIQUEMENT avec un tableau JSON : " +
  '[{"title":"","universe":"livre|film","volume":"","year":"","format":"","publisher":"","isbn":"","author":"","director":"","illustrator":"","colorist":"","synopsis":"sans spoil","genre":"genre principal en français"}]';

function toWork(info) {
  return {
    universe: info.universe === "film" ? "film" : "livre",
    title: String(info.title || ""),
    year: String(info.year || ""),
    format: info.format || "",
    publisher: info.publisher || "",
    isbn: String(info.isbn || ""),
    synopsis: info.synopsis || "",
    genre: info.genre || "",
    creators: {
      director: info.director || "",
      author: info.author || "",
      illustrator: info.illustrator || "",
      colorist: info.colorist || "",
    },
  };
}

async function analyzeImageFile(file) {
  if (!file) return;
  if (busy) return notify("Un import est déjà en cours", true);
  busy = true;
  single = null;
  URL.revokeObjectURL(thumbUrl);
  thumbUrl = URL.createObjectURL(file);
  el("import-thumb").src = thumbUrl;
  showBanner({ title: "Lecture de ta photo…", sub: "Tu peux continuer à utiliser l'app.", spinner: true, progress: {} });
  el("import-banner").scrollIntoView({ block: "nearest" });
  try {
    const image = await shrinkImage(file, 2048);
    const res = await fetch("/api/gemini", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [{ text: PHOTO_PROMPT }, { inlineData: { mimeType: "image/jpeg", data: image.split(",")[1] } }],
          },
        ],
        generationConfig: { responseMimeType: "application/json" },
      }),
    });
    const data = await readJsonSafe(res);
    if (!res.ok || data?.error) {
      throw new Error(data?.error?.message || data?.error || "Erreur Gemini");
    }
    const raw = replyText(data) || "";
    const parsed = JSON.parse(raw.replace(/```json|```/gi, "").trim() || "[]");
    const found = (Array.isArray(parsed) ? parsed : [parsed]).filter((x) => x?.title).map(toWork);
    if (!found.length) throw new Error("Aucune œuvre détectée");

    if (found.length === 1) showSingle(found[0]);
    else openDetected(found);
  } catch (err) {
    showBanner({ title: "Import impossible", sub: err.message || "Erreur analyse image", closable: true });
    notify("L'import de la photo a échoué", true);
  } finally {
    busy = false;
  }
}

function showSingle(item) {
  single = item;
  showBanner({
    title: `« ${item.title} » reconnu`,
    sub: alreadyOwned(item) ? "Déjà dans ta liste." : "",
    button: "Vérifier et ajouter",
    onButton: () => openAddModal(item),
    closable: true,
  });
}

const alreadyOwned = (item) =>
  state.allWorks.some((w) => w.universe === item.universe && normalize(w.title) === normalize(item.title));

function openDetected(found) {
  detected = found;
  detectedListEl.innerHTML = found
    .map((item, i) => {
      const owned = alreadyOwned(item);
      const meta = [item.creators.author || item.creators.director, item.publisher, owned ? "déjà dans ta liste" : ""]
        .filter(Boolean)
        .join(" · ");
      return `<li><label><input type="checkbox" value="${i}" ${owned ? "" : "checked"} />
        <span>${escapeHtml(item.title)}<small class="muted">${escapeHtml(meta)}</small></span></label>
        <select data-status="${i}" aria-label="Statut de ${escapeHtml(item.title)}">${options()}</select>
        <select class="hidden" data-note="${i}" aria-label="Note de ${escapeHtml(item.title)}">${notes}</select></li>`;
    })
    .join("");
  el("detected-all").innerHTML = options("Choisir pour toutes…");
  showList(`${found.length} œuvres trouvées`, "Décoche celles à ignorer, choisis le statut de chacune, puis ajoute.");
}

const notes = ["Pas encore noté", "★", "★★", "★★★", "★★★★", "★★★★★"].map((label, n) => `<option value="${n}">${label}</option>`).join("");
// La note n'est proposée que pour une œuvre terminée.
const toggleNotes = () => {
  for (const select of detectedListEl.querySelectorAll("select[data-status]")) {
    detectedListEl.querySelector(`select[data-note="${select.dataset.status}"]`).classList.toggle("hidden", select.value !== "termine");
  }
};
detectedListEl.addEventListener("change", toggleNotes);

const showList = (title, sub) => showBanner({ title, sub, list: true, closable: true });

// Raccourci pour une longue liste : il préremplit, chaque ligne reste modifiable.
el("detected-all").addEventListener("change", (e) => {
  if (!e.target.value) return;
  for (const select of detectedListEl.querySelectorAll("select[data-status]:not(:disabled)")) select.value = e.target.value;
  e.target.value = "";
  toggleNotes();
});

el("import-body").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (busy) return;
  const boxes = [...detectedListEl.querySelectorAll("input:checked")];
  if (!boxes.length) return notify("Coche au moins une œuvre", true);
  busy = true;

  let added = 0;
  let universe = state.universe;
  let view = "";
  const counts = {};
  const failed = [];
  for (const [index, box] of boxes.entries()) {
    const item = detected[Number(box.value)];
    const select = detectedListEl.querySelector(`select[data-status="${box.value}"]`);
    const status = select.value;
    const rating = status === "termine" ? Number(detectedListEl.querySelector(`select[data-note="${box.value}"]`).value) : 0;
    showBanner({
      title: `Import ${index + 1} sur ${boxes.length}…`,
      sub: item.title,
      spinner: true,
      progress: { value: index, max: boxes.length },
    });
    try {
      const work = await enrich(item);
      // Import en lot : on ne devine pas quand ces œuvres ont été terminées.
      await saveWork({ ...work, status, rating, progress: 0, total: work.total || 0, finishedAt: "" });
      // « Voir » mènera à la première œuvre ajoutée.
      if (!view) [universe, view] = [work.universe, status];
      counts[status] = (counts[status] || 0) + 1;
      added += 1;
      // Décochée et grisée : un nouvel essai ne créera pas de doublon.
      box.checked = false;
      box.disabled = true;
      select.disabled = true;
    } catch (err) {
      failed.push(`${item.title} : ${err.message}`);
    }
  }

  // La vue en cours n'est pas changée : « Voir » y mène quand on le souhaite.
  if (added) await loadWorks();
  busy = false;

  if (failed.length) return showList(`${added} ajoutée(s), ${failed.length} en échec`, failed.join(" · "));
  const done = `${added} œuvre${added > 1 ? "s ajoutées" : " ajoutée"}`;
  showBanner({
    title: done,
    sub: STATUSES.filter((s) => counts[s]).map((s) => `${counts[s]} dans « ${statusLabel(s)} »`).join(", "),
    button: "Voir",
    onButton: async () => {
      Object.assign(state, { universe, view });
      closePage();
      closeBanner();
      await loadWorks();
    },
    closable: true,
  });
  notify(done);
});

cameraInput.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  await analyzeImageFile(file);
  cameraInput.value = "";
});

uploadInput.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  await analyzeImageFile(file);
  uploadInput.value = "";
});

// Choix de la source dans une fenêtre : de grandes cibles pour le doigt.
const modalPhoto = document.getElementById("modal-photo");
document.getElementById("btn-photo").addEventListener("click", () => modalPhoto.showModal());
for (const [button, input] of [["btn-photo-camera", cameraInput], ["btn-photo-upload", uploadInput]]) {
  document.getElementById(button).addEventListener("click", () => {
    input.click();
    modalPhoto.close();
  });
}
