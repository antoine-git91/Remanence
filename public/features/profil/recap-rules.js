// Règles du bilan de période : quand le montrer, ce qu'il couvre, comment il félicite.
import { finishedDay, finishes, normalize, parseMeta } from "../../js/core/utils.js";

export const isoDay = (date = new Date()) => new Intl.DateTimeFormat("fr-CA").format(date);

export function addMonths(day, months) {
  const [y, m, d] = day.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, last));
  return target.toISOString().slice(0, 10);
}

export const finishedBetween = (works, from, to) =>
  works.filter((w) =>
    finishes(w).some((f) => {
      // Une année seule ne dit pas dans quelle période tombe l'œuvre.
      const value = String(f.finishedAt || "");
      const day = value.length >= 7 ? finishedDay(value) : "";
      return day >= from && day <= to;
    })
  );

// La première fois, il faut trois œuvres terminées dans la période ; ensuite, deux et le délai écoulé.
export function isDue(last, frequency, works, today) {
  const months = Number(frequency);
  if (!months) return false;
  if (last && today < addMonths(last, months)) return false;
  return finishedBetween(works, addMonths(today, -months), today).length >= (last ? 2 : 3);
}

export const periodName = (months) => ({ 3: "quel trimestre", 6: "quel semestre", 12: "quelle année" })[months] || "quel parcours";

export function giftCheer(work, tone) {
  if (!work) return "";
  const title = `« ${work.title} »`;
  const text = {
    termine: `Bravo d'être sorti de tes habitudes avec ${title}. Ta culture s'élargit.`,
    en_cours: `Belle curiosité, tu t'es lancé dans ${title}. Bonne découverte !`,
    a_voir: `Bien joué d'avoir dit oui à l'inattendu : ${title} t'attend.`,
  }[work.status];
  return text && tone === "motivant" ? `${text} Continue !` : text || "";
}

export const findWork = (works, item) =>
  item ? works.find((w) => w.universe === item.universe && normalize(w.title) === normalize(item.title)) : undefined;

// Les synthèses d'échange contiennent les mots du coach : elles ne comptent pas comme des notes.
export const ownNotes = (notes, from, to) =>
  notes.filter((n) => {
    const day = String(n.created_at || "").slice(0, 10);
    return day >= from && day <= to && !n.content.startsWith("Synthèse d'un échange");
  });

// Ce sur quoi le cadeau s'appuie, vérifié : une note recopiée mot pour mot, sinon un thème d'une œuvre terminée.
export function giftLink(idea, works, notes) {
  const source = works.find((w) => w.status !== "a_voir" && normalize(w.title) === normalize(idea.source));
  if (!source) return "";
  const quote = String(idea.quote || "").trim();
  const said =
    normalize(quote).length >= 8 &&
    notes.some((n) => n.work_id === source.id && !n.content.startsWith("Synthèse d'un échange") && normalize(n.content).includes(normalize(quote)));
  if (said) return `Tu as écrit sur « ${source.title} » : « ${quote} »`;
  const theme = String(idea.theme || "").trim();
  return theme && theme.length <= 80 ? `Même thème que « ${source.title} » : ${theme}.` : "";
}
