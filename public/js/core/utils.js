import { icon } from "./icons.js";
// Libellés, formats et petites fonctions sans effet sur la page.

export const STATUS_LABELS = { en_cours: "En cours", a_voir: "À découvrir", termine: "Terminé" };
export const statusLabel = (status) => STATUS_LABELS[status] || status || "";
export const stars = (rating) => (rating > 0 ? icon("star").repeat(Math.min(rating, 5)) : "");

// D1 enregistre les dates en UTC, sous la forme "AAAA-MM-JJ HH:MM:SS".
export function formatDate(value) {
  const date = new Date(`${String(value || "").replace(" ", "T")}Z`);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
}

export function parseMeta(work) {
  try {
    const parsed = work.data_json ? JSON.parse(work.data_json) : {};
    return {
      creators: parsed.creators || {},
      year: parsed.year || "",
      format: parsed.format || "",
      synopsis: parsed.synopsis || "",
      owned: Boolean(parsed.owned),
      liked: Boolean(parsed.liked),
      genre: parsed.genre || "",
      publisher: parsed.publisher || "",
      isbn: parsed.isbn || "",
      rating: Number(parsed.rating) || 0,
      series: parsed.series || {},
      finishedAt: parsed.finishedAt,
      addedAt: parsed.addedAt,
      history: Array.isArray(parsed.history) ? parsed.history : [],
      editions: Array.isArray(parsed.editions) ? parsed.editions : [],
      why: parsed.why,
      whyFrom: parsed.whyFrom,
      about: parsed.about,
    };
  } catch {
    return { creators: {}, year: "", format: "", synopsis: "", genre: "", publisher: "", isbn: "", rating: 0, series: {}, history: [], editions: [] };
  }
}

// Jours écoulés depuis une date « AAAA-MM-JJ » ; null si elle est inconnue.
export function daysSince(date) {
  if (!date) return null;
  const today = new Intl.DateTimeFormat("fr-CA").format(new Date());
  const days = Math.round((Date.parse(today) - Date.parse(date)) / 86400000);
  return Number.isNaN(days) ? null : Math.max(0, days);
}

export function finishAge(days) {
  if (days <= 30) return `${days} jour${days > 1 ? "s" : ""}`;
  if (days < 365) return `${Math.min(11, Math.max(1, Math.round(days / 30)))} mois`;
  const years = Math.floor(days / 365.25) || 1;
  return `${years} an${years > 1 ? "s" : ""}`;
}

// Une réponse de Gemini peut arriver en plusieurs morceaux (sa réflexion interne n'en fait pas partie).
export function replyText(data) {
  const parts = data?.candidates?.[0]?.content?.parts || [];
  return parts.filter((p) => !p.thought).map((p) => p.text || "").join("").trim();
}

export const normalize = (text) =>
  String(text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

// Les rôles de dessinateur et de coloriste n'ont de sens que pour une BD, un manga ou des comics.
export function isComic({ genre = "", format = "", creators = {} }) {
  return Boolean(creators.illustrator || creators.colorist) || /bandes? dessin|roman graphique|manga|comics?|\bbd\b/i.test(`${genre} ${format}`);
}

// Réduit l'image : envoi plus léger à Gemini, couverture assez petite pour la base.
export async function shrinkImage(file, maxSize, quality = 0.82) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", quality);
}

export function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));
}

// Une œuvre telle que lue dans D1, remise au format attendu pour l'enregistrer.
export function toPayload(work) {
  return {
    ...parseMeta(work),
    id: work.id,
    universe: work.universe,
    title: work.title,
    status: work.status,
    progress: Number(work.progress) || 0,
    total: Number(work.total) || 0,
    tmdbId: work.tmdb_id,
    tmdbUrl: work.tmdb_url,
    posterUrl: work.poster_url,
  };
}

// « Terminé en » : un jour complet (rempli par l'appli), un mois (AAAA-MM) ou une année (AAAA).
export function finishedDay(value) {
  const text = String(value || "");
  const day = /^\d{4}-\d{2}-\d{2}/.test(text) ? text.slice(0, 10) : /^\d{4}-\d{2}$/.test(text) ? `${text}-15` : /^\d{4}$/.test(text) ? `${text}-07-01` : "";
  const today = new Intl.DateTimeFormat("fr-CA").format(new Date());
  return day > today && text.length < 10 ? today : day;
}

export function finishedText(value) {
  const text = String(value || "");
  if (text.length < 7) return text;
  return new Date(`${text.slice(0, 7)}-15T12:00:00Z`).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
}

// Une œuvre revue ou relue garde ses fois précédentes : { finishedAt, rating }.
export function finishes(work) {
  const meta = parseMeta(work);
  return work.status === "termine" ? [...meta.history, { finishedAt: meta.finishedAt, rating: meta.rating }] : meta.history;
}
export const seen = (work) => work.status === "termine" || parseMeta(work).history.length > 0;
export const lastRating = (work) => parseMeta(work).rating || parseMeta(work).history.at(-1)?.rating || 0;
