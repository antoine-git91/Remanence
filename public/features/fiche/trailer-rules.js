// Quelle vidéo TMDb montrer, et ce qu'on peut dire de sa langue. Sans DOM.
export function pickTrailer(videos, original = false) {
  const usable = videos.filter((v) => v.site === "YouTube" && /^[\w-]{6,20}$/.test(v.key) && ["Trailer", "Teaser"].includes(v.type));
  const subtitled = (v) => /vost/i.test(v.name);
  const dubbed = (v) => /\bvf\b/i.test(v.name);
  const rank = (v) => (v.type === "Trailer" ? 0 : 4) + (dubbed(v) ? 0 : subtitled(v) ? 2 : 1) + (v.official ? 0 : 0.5);
  const [best] = usable.sort((a, b) => rank(a) - rank(b));
  if (!best) return null;
  const version = original ? "Version originale (pas de version française trouvée)" : dubbed(best) ? "En VF" : subtitled(best) ? "Version originale sous-titrée" : "Version française d'après TMDb";
  return { key: best.key, version };
}
