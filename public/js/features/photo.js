// Ajout par photo, une ou plusieurs œuvres, suivi dans un bandeau qui ne bloque pas l'app.
import { readJsonSafe, saveWork } from "../api.js";
import { cameraInput, uploadInput } from "../dom.js";
import { enrich } from "./enrich.js";
import { duplicateOf, withEdition } from "./match-rules.js";
import { propose } from "./proposals.js";
import { loadWorks } from "../library.js";
import { closePage } from "../pages.js";
import { state } from "../state.js";
import { notify } from "../ui.js";
import { escapeHtml, shrinkImage, statusLabel, replyText, toPayload } from "../utils.js";

// --- Prise de photo & upload vers /api/gemini ---
const el = (id) => document.getElementById(id);
const detectedListEl = el("detected-list");
let detected = [];
const STATUSES = ["a_voir", "en_cours", "termine"];
const options = (first) => (first ? `<option value="">${first}</option>` : "") + STATUSES.map((s) => `<option value="${s}">${statusLabel(s)}</option>`).join("");
let busy = false;
let thumbUrl = "";
let action = null; // ce que fait le bouton principal du bandeau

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
    volume: String(info.volume || ""),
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

    openDetected(found);
  } catch (err) {
    showBanner({ title: "Import impossible", sub: err.message || "Erreur analyse image", closable: true });
    notify("L'import de la photo a échoué", true);
  } finally {
    busy = false;
  }
}

function openDetected(found) {
  detected = found;
  detectedListEl.innerHTML = found
    .map((item, i) => {
      const owned = duplicateOf(state.allWorks, item);
      const meta = [item.creators.author || item.creators.director, item.publisher].filter(Boolean).join(" · ");
      const dup = owned
        ? `<p class="detected__dup">Déjà dans ta liste (${escapeHtml(statusLabel(owned.status).toLowerCase())})</p>
           <select data-dup="${i}" aria-label="Que faire de ${escapeHtml(item.title)}"><option value="skip">Ne pas ajouter</option>
           <option value="update">Mettre à jour l'édition</option><option value="both">Garder les deux</option></select>`
        : "";
      return `<li data-row="${i}"><label><input type="checkbox" value="${i}" ${owned ? "" : "checked"} />
        <span class="detected__name">${escapeHtml(item.title)}<small class="muted">${escapeHtml(meta)}</small></span>
        <span class="detected__cover" data-cover></span></label>
        ${dup}<select data-status="${i}" aria-label="Statut de ${escapeHtml(item.title)}">${options()}</select>
        <select class="hidden" data-note="${i}" aria-label="Note de ${escapeHtml(item.title)}">${notes}</select>
        <button type="button" class="linkish detected__toggle" data-toggle aria-expanded="false">Recherche de la couverture…</button>
        <div class="props hidden"></div></li>`;
    })
    .join("");
  el("detected-all").innerHTML = options("Choisir pour toutes…");
  el("detected-all").classList.toggle("hidden", found.length === 1);
  showList(`${found.length} œuvre${found.length > 1 ? "s trouvées" : " trouvée"}`, "Vérifie les couvertures, choisis le statut, puis ajoute.");
  search(found);
}

// La liste s'affiche tout de suite ; les couvertures arrivent ensuite, deux à la fois.
function search(found) {
  let next = 0;
  const waiting = found.map((item) => {
    let done;
    item.lookup = new Promise((resolve) => (done = resolve));
    return done;
  });
  const worker = async () => {
    while (next < found.length && detected === found) {
      const i = next++;
      const result = await propose(found[i]);
      found[i].result = result;
      found[i].choice = result.choice;
      waiting[i]();
      if (detected === found) showProposals(i);
    }
  };
  worker();
  worker();
}

const coverImg = (p) => (p?.posterUrl ? `<img src="${escapeHtml(p.posterUrl)}" alt="" />` : "");

function showProposals(i) {
  const row = detectedListEl.querySelector(`li[data-row="${i}"]`);
  if (!row) return;
  const { result, choice } = detected[i];
  const { list, warning } = result;
  row.querySelector("[data-cover]").innerHTML = coverImg(choice);
  const toggle = row.querySelector("[data-toggle]");
  const state_ = !list.length ? "Aucune proposition trouvée" : choice?.posterUrl ? `Voir les propositions (${list.length})` : `Couverture à choisir (${list.length})`;
  toggle.textContent = warning ? `${state_} · ${warning}` : state_;
  toggle.disabled = !list.length;
  toggle.classList.toggle("detected__toggle--todo", Boolean(list.length) && !choice?.posterUrl);
  row.querySelector(".props").innerHTML =
    list
      .map((p, n) => {
        const about = [p.publisher, p.year].filter(Boolean).join(" · ");
        return `<button type="button" class="prop" data-pick="${n}" aria-pressed="${p === choice}">
          ${coverImg(p) || '<span class="prop__none">Sans image</span>'}<span>${escapeHtml(p.title)}</span><small class="muted">${escapeHtml(about)}</small></button>`;
      })
      .join("") + `<button type="button" class="prop" data-pick="-1" aria-pressed="${!choice}"><span class="prop__none">Aucune</span></button>`;
}

detectedListEl.addEventListener("click", (e) => {
  const row = e.target.closest("li[data-row]");
  if (!row) return;
  const panel = row.querySelector(".props");
  const toggle = e.target.closest("[data-toggle]");
  if (toggle) {
    toggle.setAttribute("aria-expanded", String(!panel.classList.toggle("hidden")));
    return;
  }
  const pick = e.target.closest("[data-pick]");
  if (!pick) return;
  const item = detected[Number(row.dataset.row)];
  item.choice = item.result.list[Number(pick.dataset.pick)] || null;
  showProposals(Number(row.dataset.row));
  panel.classList.add("hidden");
  row.querySelector("[data-toggle]").setAttribute("aria-expanded", "false");
});

// Doublon : la case et le choix disent la même chose.
detectedListEl.addEventListener("change", (e) => {
  const row = e.target.closest("li[data-row]");
  const dup = row?.querySelector("select[data-dup]");
  if (!dup) return;
  const box = row.querySelector("input[type=checkbox]");
  if (e.target === dup) box.checked = dup.value !== "skip";
  else if (e.target === box) dup.value = box.checked ? "both" : "skip";
});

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
      await item.lookup;
      const { lookup, result, choice, volume, ...read } = item;
      const work = await enrich(read, choice);
      const owned = detectedListEl.querySelector(`select[data-dup="${box.value}"]`)?.value === "update" && duplicateOf(state.allWorks, item);
      let shownStatus = status;
      if (owned) {
        // Statut, note, dates et impressions restent ceux d'avant.
        await saveWork(withEdition(toPayload(owned), work));
        shownStatus = owned.status;
      } else {
        // Import en lot : on ne devine pas quand ces œuvres ont été terminées.
        await saveWork({ ...work, status, rating, progress: 0, total: work.total || 0, finishedAt: "" });
      }
      // « Voir » mènera à la première œuvre ajoutée.
      if (!view) [universe, view] = [work.universe, shownStatus];
      counts[shownStatus] = (counts[shownStatus] || 0) + 1;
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
  const done = `${added} œuvre${added > 1 ? "s enregistrées" : " enregistrée"}`;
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
for (const [button, input] of [["btn-photo-camera", cameraInput], ["btn-photo-upload", uploadInput]]) {
  document.getElementById(button).addEventListener("click", () => {
    input.click();
    modalPhoto.close();
  });
}
