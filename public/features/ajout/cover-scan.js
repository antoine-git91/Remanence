// En secours : lire un livre introuvable dans les catalogues sur ses propres couvertures.
import { setIcon } from "../../js/core/icons.js";
import { readJsonSafe } from "../../js/data/api.js";
import { useBook } from "./search.js";
import { notify } from "../../ui/messages.js";
import { shrinkImage, replyText } from "../../js/core/utils.js";

const el = (id) => document.getElementById(id);
const SIDES = { "rescue-front": "Couverture", "rescue-back": "4ᵉ de couverture" };
const photos = {};
let session = 0; // une réponse tardive ne doit pas remplir une autre fiche

const PROMPT =
  "Ces photos montrent un seul et même livre (couverture et/ou 4e de couverture). Relève uniquement ce qui y est écrit, " +
  "sans rien compléter de mémoire : laisse vide ce qui n'est pas lisible. « synopsis » : résume sans spoil, en 2 ou 3 phrases, " +
  "le texte de la 4e de couverture s'il est visible. « genre » : genre principal en français. " +
  'Réponds UNIQUEMENT avec un objet JSON : {"title":"","author":"","publisher":"","year":"","isbn":"","synopsis":"","genre":""}';

// Un chiffre mal lu fausse la clé de contrôle : mieux vaut pas d'ISBN qu'un faux.
function validIsbn(text) {
  const code = String(text || "").replace(/[^0-9]/g, "");
  if (code.length !== 13) return "";
  const sum = [...code].reduce((total, digit, i) => total + Number(digit) * (i % 2 ? 3 : 1), 0);
  return sum % 10 ? "" : code;
}

function reset() {
  session += 1;
  for (const [id, label] of Object.entries(SIDES)) {
    delete photos[id];
    el(id).value = "";
    setIcon(document.querySelector(`label[for="${id}"]`), "camera", label);
  }
  el("btn-rescue").disabled = true;
  el("rescue-status").textContent = "";
}
el("modal-search").addEventListener("close", reset);

for (const [id, label] of Object.entries(SIDES)) {
  el(id).addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    photos[id] = file;
    setIcon(document.querySelector(`label[for="${id}"]`), "check", label);
    el("btn-rescue").disabled = false;
  });
}

el("btn-rescue").addEventListener("click", async () => {
  const current = session;
  el("btn-rescue").disabled = true;
  el("rescue-status").textContent = "Lecture des photos…";
  try {
    const images = await Promise.all(Object.keys(SIDES).filter((id) => photos[id]).map((id) => shrinkImage(photos[id], 2048)));
    const res = await fetch("/api/gemini", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [{ text: PROMPT }, ...images.map((image) => ({ inlineData: { mimeType: "image/jpeg", data: image.split(",")[1] } }))],
          },
        ],
        generationConfig: { responseMimeType: "application/json" },
      }),
    });
    const data = await readJsonSafe(res);
    if (!res.ok || data?.error) throw new Error(data?.error?.message || data?.error || "Erreur Gemini");
    const raw = replyText(data) || "";
    const parsed = JSON.parse(raw.replace(/```json|```/gi, "").trim() || "{}");
    const book = Array.isArray(parsed) ? parsed[0] : parsed;
    if (!book?.title) throw new Error("Titre illisible : reprends la photo de la couverture, bien à plat");
    const posterUrl = photos["rescue-front"] ? await shrinkImage(photos["rescue-front"], 480, 0.75) : "";
    if (current !== session) return;
    useBook({ ...book, isbn: validIsbn(book.isbn), posterUrl });
    notify("Fiche remplie depuis tes photos : relis avant d'enregistrer");
  } catch (err) {
    if (current !== session) return;
    el("rescue-status").textContent = err.message || "Lecture impossible";
    el("btn-rescue").disabled = false;
  }
});
