// Ajout par photo, une ou plusieurs œuvres.
import { readJsonSafe, saveWork } from "../api.js";
import { cameraInput, scanStatusEl, uploadInput } from "../dom.js";
import { enrich } from "./enrich.js";
import { openAddModal } from "./form.js";
import { loadWorks } from "../library.js";
import { state } from "../state.js";
import { notify } from "../ui.js";
import { escapeHtml, normalize, shrinkImage } from "../utils.js";

// --- Prise de photo & upload vers /api/gemini ---
const modalDetected = document.getElementById("modal-detected");
const detectedListEl = document.getElementById("detected-list");
let detected = [];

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

async function analyzeImageFile(file, sourceLabel) {
  if (!file) return;
  scanStatusEl.textContent = `${sourceLabel} en cours...`;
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
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const parsed = JSON.parse(raw.replace(/```json|```/gi, "").trim() || "[]");
    const found = (Array.isArray(parsed) ? parsed : [parsed]).filter((x) => x?.title).map(toWork);
    if (!found.length) throw new Error("Aucune œuvre détectée");

    scanStatusEl.textContent = "";
    if (found.length === 1) openAddModal(found[0]);
    else openDetected(found);
  } catch (err) {
    scanStatusEl.textContent = "";
    notify(err.message || "Erreur analyse image", true);
  }
}

const alreadyOwned = (item) =>
  state.allWorks.some((w) => w.universe === item.universe && normalize(w.title) === normalize(item.title));

function openDetected(found) {
  detected = found;
  document.getElementById("detected-title").textContent = `${found.length} œuvres détectées`;
  detectedListEl.innerHTML = found
    .map((item, i) => {
      const owned = alreadyOwned(item);
      const meta = [item.creators.author || item.creators.director, item.publisher, owned ? "déjà dans ta liste" : ""]
        .filter(Boolean)
        .join(" · ");
      return `<li><label><input type="checkbox" value="${i}" ${owned ? "" : "checked"} />
        <span>${escapeHtml(item.title)}<small class="muted">${escapeHtml(meta)}</small></span></label></li>`;
    })
    .join("");
  modalDetected.showModal();
}

document.getElementById("form-detected").addEventListener("submit", async (e) => {
  e.preventDefault();
  const boxes = [...detectedListEl.querySelectorAll("input:checked")];
  if (!boxes.length) return notify("Coche au moins une œuvre", true);
  const button = document.getElementById("btn-add-detected");
  const status = document.getElementById("detected-status").value;
  button.disabled = true;

  let added = 0;
  let universe = state.universe;
  for (const [index, box] of boxes.entries()) {
    button.textContent = `Ajout ${index + 1} sur ${boxes.length}...`;
    try {
      const work = await enrich(detected[Number(box.value)]);
      await saveWork({ ...work, status, progress: 0, total: work.total || 0 });
      universe = work.universe;
      added += 1;
      // Décochée et grisée : un nouvel essai ne créera pas de doublon.
      box.checked = false;
      box.disabled = true;
    } catch (err) {
      notify(`${detected[Number(box.value)].title} : ${err.message}`, true);
    }
  }

  button.disabled = false;
  button.textContent = "Ajouter la sélection";
  if (added === boxes.length) modalDetected.close();
  if (added) {
    notify(`${added} œuvre(s) ajoutée(s)`);
    state.universe = universe;
    state.view = status;
    state.showProfile = false;
    await loadWorks();
  }
});

cameraInput.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  await analyzeImageFile(file, "Capture photo");
  cameraInput.value = "";
});

uploadInput.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  await analyzeImageFile(file, "Import photo");
  uploadInput.value = "";
});

const photoButton = document.getElementById("btn-photo");
const photoMenu = document.getElementById("photo-menu");
function setPhotoMenu(open) {
  photoMenu.classList.toggle("hidden", !open);
  photoButton.setAttribute("aria-expanded", String(open));
}
photoButton.addEventListener("click", () => setPhotoMenu(photoMenu.classList.contains("hidden")));
document.addEventListener("click", (e) => {
  if (!photoButton.contains(e.target)) setPhotoMenu(false);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") setPhotoMenu(false);
});
