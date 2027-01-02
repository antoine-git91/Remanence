// Ajout par photo, une ou plusieurs œuvres, suivi dans un bandeau qui ne bloque pas l'app.
import { cover } from "../../ui/cover.js";
import { own, save } from "../../js/actions/works.js";
import { readJsonSafe } from "../../js/data/api.js";
import { finishedDate } from "../../ui/finished-date.js";
import { onPhoto } from "../../ui/photo-choice.js";
import { enrich } from "./enrich.js";
import { addEdition, duplicateOf, groupEditions, isSure, withEdition } from "./match-rules.js";
import { propose } from "../ia/proposals.js";
import { loupe } from "../../ui/zoom.js";
import { loadWorks } from "../liste/library.js";
import { closePage } from "../../js/core/pages.js";
import { state } from "../../js/core/state.js";
import { notify } from "../../ui/messages.js";
import { escapeHtml, shrinkImage, statusLabel, replyText, toPayload } from "../../js/core/utils.js";

// --- Prise de photo & upload vers /api/gemini ---
const el = (id) => document.getElementById(id);
const detectedListEl = el("detected-list");
let detected = [];
const STATUSES = ["a_voir", "en_cours", "termine"];
const options = (first) => (first ? `<option value="">${first}</option>` : "") + STATUSES.map((s) => `<option value="${s}">${statusLabel(s)}</option>`).join("");
let busy = false;
let thumbUrl = "";
let action = null; // ce que fait le bouton principal du bandeau

const TO_CHECK = "à vérifier";

// Réduite ou non, la liste se rouvre par le même petit bouton.
function setToggle(hidden) {
  const button = el("import-toggle");
  button.textContent = hidden ? "+" : "−";
  button.setAttribute("aria-label", hidden ? "Voir la liste" : "Réduire la liste");
  button.setAttribute("aria-expanded", String(!hidden));
}

// Affiche le bandeau dans un état donné ; tout ce qui n'est pas demandé est masqué.
function showBanner({ title, sub = "", spinner = false, progress, list = false, button, onButton, closable = false }) {
  el("import-banner").classList.remove("hidden");
  el("import-title").textContent = title;
  el("import-sub").textContent = sub;
  // La liste à vérifier tient son titre et sa consigne sur une ligne.
  el("import-banner").classList.toggle("import--list", list && sub === TO_CHECK);
  el("import-spinner").classList.toggle("hidden", !spinner);
  const bar = el("import-progress");
  bar.classList.toggle("hidden", progress === undefined);
  // Sans valeur, la barre est « indéterminée » (animation du navigateur).
  if (progress?.max) Object.assign(bar, progress);
  else bar.removeAttribute("value");
  el("import-body").classList.toggle("hidden", !list);
  el("import-toggle").classList.toggle("hidden", !list);
  setToggle(false);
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
  setToggle(hidden);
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

// Ce qui sera enregistré : un autre livre choisi apporte son titre et son auteur.
function effective(item) {
  const { choice } = item;
  if (!choice || item.universe === "film" || isSure(item, choice)) return item;
  return { ...item, title: choice.title, creators: { ...item.creators, author: choice.author || "" }, publisher: "", year: "", isbn: "" };
}
const about = (item) => [item.creators.author || item.creators.director, item.publisher].filter(Boolean).join(" · ");

function duplicateBlock(item, i) {
  const owned = duplicateOf(state.allWorks, item);
  return owned
    ? `<p class="detected__dup">Déjà dans ta liste (${escapeHtml(statusLabel(owned.status).toLowerCase())})</p>
       <select data-dup="${i}" aria-label="Que faire de ${escapeHtml(item.title)}"><option value="skip">Ne pas ajouter</option>
       <option value="update">Mettre à jour l'édition</option><option value="add">Ajouter cette édition</option></select>`
    : "";
}

function openDetected(found) {
  detected = found;
  detectedListEl.innerHTML = found
    .map((item, i) => {
      const owned = duplicateOf(state.allWorks, item);
      return `<li data-row="${i}" data-owned="${owned?.id || ""}"><label><input type="checkbox" value="${i}" ${owned ? "" : "checked"} />
        <span class="detected__name"><span data-title>${escapeHtml(item.title)}</span><small class="muted" data-about>${escapeHtml(about(item))}</small></span>
        <span class="detected__cover" data-cover></span></label>
        <div data-dupbox>${duplicateBlock(item, i)}</div><select data-status="${i}" aria-label="Statut de ${escapeHtml(item.title)}">${options()}</select>
        <select class="hidden" data-note="${i}" aria-label="Note de ${escapeHtml(item.title)}">${notes}</select>
        <button type="button" class="btn detected__toggle" data-toggle aria-haspopup="dialog" disabled><span class="import__spinner" aria-hidden="true"></span> Je cherche la couverture…</button></li>`;
    })
    .join("");
  el("detected-owned").checked = true;
  el("detected-all").innerHTML = options("Choisir pour toutes…");
  el("detected-all").classList.toggle("hidden", found.length === 1);
  showList(`${found.length} œuvre${found.length > 1 ? "s trouvées" : " trouvée"}`, TO_CHECK);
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
  const item = detected[i];
  const { result, choice } = item;
  const { list, warning } = result;
  const film = item.universe === "film";
  const shown = effective(item);
  row.querySelector("[data-title]").textContent = shown.title;
  row.querySelector("[data-about]").textContent = about(shown);
  row.querySelector("[data-cover]").innerHTML = cover(choice?.posterUrl, { universe: shown.universe, cls: "detected__none" });
  // Un autre livre choisi peut être, ou ne plus être, un doublon.
  const owned = duplicateOf(state.allWorks, shown)?.id || "";
  if (owned !== row.dataset.owned) {
    row.dataset.owned = owned;
    row.querySelector("[data-dupbox]").innerHTML = duplicateBlock(shown, i);
    row.querySelector("input[type=checkbox]").checked = !owned;
    toggleDate();
  }
  const toggle = row.querySelector("[data-toggle]");
  const count = list.length;
  const label = !count
    ? "Aucune proposition trouvée"
    : !choice
      ? `${film ? "Film à choisir" : "Livre à choisir"} (${count})`
      : count === 1
        ? "Voir la proposition"
        : `Voir les ${count} ${film ? "films" : "éditions"}`;
  // Deux vignettes annoncent qu'il y a des images à voir.
  const peek = list.filter((p) => p.posterUrl).slice(0, 2).map(coverImg).join("");
  toggle.innerHTML = `${peek ? `<span class="detected__peek">${peek}</span>` : ""}<span>${escapeHtml(warning ? `${label} · ${warning}` : label)}</span>${count ? '<span class="detected__go" aria-hidden="true">›</span>' : ""}`;
  toggle.disabled = !count;
  toggle.classList.toggle("detected__toggle--todo", Boolean(count) && !choice);
}

const sheet = el("modal-editions");
let shownRow = -1;

// Toutes les propositions en grille, numérotées : rien n'est caché sur le côté.
function openChoices(i) {
  const item = detected[i];
  const { list } = item.result;
  const film = item.universe === "film";
  shownRow = i;
  sheet.dataset.tone = item.universe;
  el("editions-title").textContent = `${film ? "Choisir le film" : "Choisir l'édition"} (${list.length})`;
  let number = 0;
  const card = (p) => {
    number += 1;
    const under = film ? [p.title, p.year] : [p.publisher || p.year || "Sans éditeur", p.publisher ? p.year : "éditeur inconnu"];
    return `<li class="prop-box"><button type="button" class="prop" data-pick="${list.indexOf(p)}" aria-pressed="${p === item.choice}">
      ${cover(p.posterUrl, { universe: film ? "film" : "livre", cls: "prop__none" })}<span>${escapeHtml(under[0] || "")}</span><small class="muted">${escapeHtml(under[1] || "")}</small></button>
      <span class="prop__num">${number}</span>${loupe(p.posterUrl)}</li>`;
  };
  // Des livres différents gardent leur titre au-dessus de leurs éditions.
  const groups = film ? [{ editions: list }] : groupEditions(list);
  el("editions-body").innerHTML = groups
    .map((g) => `${film ? "" : `<p class="choices__name">${escapeHtml([g.title, g.author].filter(Boolean).join(" · "))}</p>`}<ul class="prop-grid">${g.editions.map(card).join("")}</ul>`)
    .join("");
  sheet.showModal();
  el("editions-body").scrollTop = 0;
}

detectedListEl.addEventListener("click", (e) => {
  const toggle = e.target.closest("[data-toggle]");
  if (toggle) openChoices(Number(toggle.closest("li[data-row]").dataset.row));
});

sheet.addEventListener("click", (e) => {
  // Toucher à côté referme.
  if (e.target === sheet) return sheet.close();
  const pick = e.target.closest("[data-pick]");
  if (!pick) return;
  const item = detected[shownRow];
  item.choice = item.result.list[Number(pick.dataset.pick)] || null;
  item.picked = true;
  showProposals(shownRow);
  sheet.close();
});

// Doublon : la case et le choix disent la même chose.
detectedListEl.addEventListener("change", (e) => {
  const row = e.target.closest("li[data-row]");
  const dup = row?.querySelector("select[data-dup]");
  if (!dup) return;
  const box = row.querySelector("input[type=checkbox]");
  if (e.target === dup) box.checked = dup.value !== "skip";
  else if (e.target === box) dup.value = box.checked ? "add" : "skip";
});

const notes = ["Pas encore noté", "★", "★★", "★★★", "★★★★", "★★★★★"].map((label, n) => `<option value="${n}">${label}</option>`).join("");
// La note n'est proposée que pour une œuvre terminée.
const toggleNotes = () => {
  for (const select of detectedListEl.querySelectorAll("select[data-status]")) {
    detectedListEl.querySelector(`select[data-note="${select.dataset.status}"]`).classList.toggle("hidden", select.value !== "termine");
  }
};
detectedListEl.addEventListener("change", toggleNotes);

// Une seule œuvre gardée, en « Terminé » : on demande quand, comme à l'ajout. À plusieurs, on ne devine pas.
const dateBox = Object.assign(document.createElement("div"), { className: "detected__date" });
dateBox.innerHTML = `<label for="detected-year">Terminé en</label><input type="hidden" /><div class="row finished-when">
  <select id="detected-month" aria-label="Mois de fin (facultatif)"></select><select id="detected-year" aria-label="Année de fin"></select></div>`;
const dateInput = dateBox.querySelector("input");
const setDate = finishedDate(dateInput, ...dateBox.querySelectorAll("select"));
function toggleDate() {
  const kept = detectedListEl.querySelectorAll("input[type=checkbox]:checked");
  const row = kept.length === 1 && kept[0].closest("li");
  // Une œuvre déjà dans la liste garde ses dates.
  if (!row || row.querySelector("[data-dup]") || row.querySelector("select[data-status]").value !== "termine") return dateBox.remove();
  if (dateBox.parentElement === row) return;
  row.querySelector("select[data-note]").after(dateBox);
  setDate(new Intl.DateTimeFormat("fr-CA").format(new Date()));
  // La liste est courte : la date ne doit pas rester cachée dessous.
  dateBox.scrollIntoView({ block: "nearest" });
}
detectedListEl.addEventListener("change", toggleDate);

const showList = (title, sub) => showBanner({ title, sub, list: true, closable: true });

// Raccourci pour une longue liste : il préremplit, chaque ligne reste modifiable.
el("detected-all").addEventListener("change", (e) => {
  if (!e.target.value) return;
  for (const select of detectedListEl.querySelectorAll("select[data-status]:not(:disabled)")) select.value = e.target.value;
  e.target.value = "";
  toggleNotes();
  toggleDate();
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
  const finishedAt = dateBox.isConnected ? dateInput.value : "";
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
      const { lookup, result, choice, volume, picked, ...read } = effective(item);
      // Une édition choisie à la main l'emporte sur ce qui a été lu sur la photo.
      if (picked && choice && read.universe === "livre") Object.assign(read, { publisher: "", year: "", isbn: "" });
      const work = await enrich(read, choice);
      if (choice?.isbn && !work.isbn) work.isbn = choice.isbn;
      const action = detectedListEl.querySelector(`select[data-dup="${box.value}"]`)?.value;
      const mine = el("detected-owned").checked;
      const owned = (action === "update" || action === "add") && duplicateOf(state.allWorks, read);
      let shownStatus = status;
      if (owned) {
        // Statut, note, dates et impressions restent ceux d'avant.
        const next = action === "add" ? addEdition(toPayload(owned), work) : withEdition(toPayload(owned), work);
        if (next) await save({ ...next, owned: next.owned || mine }, owned);
        else if (mine) await own([owned.id], true);
        shownStatus = owned.status;
      } else {
        // Import en lot : pas de date, on ne devine pas quand ces œuvres ont été terminées.
        await save({ ...work, owned: mine, status, rating, progress: 0, total: work.total || 0, finishedAt });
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

onPhoto(analyzeImageFile);
