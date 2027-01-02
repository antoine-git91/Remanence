// Catalogue de la Bibliothèque nationale de France (SRU, sans clé) et son service de couvertures.
// Données sous Licence ouverte, source : BnF.
const HEADERS = { "User-Agent": "Remanence/1.0 (https://remanence-back.louchardantoine.workers.dev)" };
const TIMEOUT = 7000;

const decode = (text) =>
  text
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");

function values(record, name) {
  const re = new RegExp(`<dc:${name}(?:\\s[^>]*)?>([\\s\\S]*?)</dc:${name}>`, "g");
  return [...record.matchAll(re)].map((m) => decode(m[1]).trim());
}

// « Herbert, Frank (1920-1986). Auteur du texte » devient « Frank Herbert ».
function personName(creator) {
  const name = creator.replace(/\s*\([^)]*\)/g, "").split(". ")[0].replace(/\.$/, "");
  const [last, first] = name.split(", ");
  return first ? `${first} ${last}` : name;
}

export function parseRecords(xml) {
  return xml
    .split(/<(?:\w+:)?recordData[\s>]/)
    .slice(1)
    .map((record) => {
      const identifiers = values(record, "identifier");
      const ark = identifiers.join(" ").match(/ark:\/12148\/\w+/)?.[0] || "";
      const isbn = identifiers.map((i) => i.match(/ISBN\s*([\d\- ]{9,}[\dXx])/)?.[1]).find(Boolean);
      const creators = values(record, "creator");
      const authors = creators.filter((c) => /Auteur/i.test(c));
      return {
        key: ark,
        title: (values(record, "title")[0] || "").split(" / ")[0].trim(),
        author: (authors.length ? authors : creators.slice(0, 1)).map(personName).join(", "),
        year: (values(record, "date")[0] || "").match(/\d{4}/)?.[0] || "",
        pages: Number(values(record, "format").join(" ").match(/(\d+)\s*p\./)?.[1] || 0),
        publisher: (values(record, "publisher")[0] || "").replace(/\s*\([^)]*\)\s*$/, ""),
        isbn: (isbn || "").replace(/[^\dXx]/g, ""),
        posterUrl: "",
        sourceUrl: ark ? `https://catalogue.bnf.fr/${ark}` : "",
        // Une BD se reconnaît au sujet, au type ou aux rôles indiqués dans la notice.
        genre: /bandes? dessin|mangas?\b|comics\b|\bcoloriste\b|\bscénariste\b/i.test(
          ["subject", "type", "description"].flatMap((name) => values(record, name)).concat(creators).join(" ")
        )
          ? "Bande dessinée"
          : "",
        source: "BnF",
      };
    })
    .filter((book) => book.title);
}

// Le service répond par une erreur quand il n'a pas d'image : on ne garde que les couvertures réelles.
async function addCover(book) {
  if (!book.key) return;
  const url = `https://openapi.bnf.fr/couverture/image/image/recupererImage?idArk=${book.key}&couverture=1&taille=originale&largeur=500&hauteur=750`;
  try {
    const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(TIMEOUT) });
    if (res.ok && res.headers.get("content-type")?.startsWith("image/")) book.posterUrl = url;
    await res.body?.cancel();
  } catch {
    // Pas de couverture : le reste de la notice reste utile.
  }
}

async function query(cql, limit) {
  const url = new URL("https://catalogue.bnf.fr/api/SRU");
  url.search = new URLSearchParams({
    version: "1.2",
    operation: "searchRetrieve",
    recordSchema: "dublincore",
    maximumRecords: String(limit),
    query: cql,
  }).toString();
  const res = await fetch(url.toString(), { headers: HEADERS, signal: AbortSignal.timeout(TIMEOUT) });
  if (!res.ok) throw new Error("Erreur BnF");
  const books = parseRecords(await res.text());
  await Promise.all(books.map(addCover));
  return books;
}

const clean = (text) => text.replace(/["\\]/g, " ").trim();

// « doctype a » : les textes imprimés seulement.
const INDEXES = { q: "anywhere all", author: "author all", publisher: "publisher all", year: "publicationdate any" };
export function searchBnf(fields, limit = 6) {
  const criteria = Object.entries(INDEXES)
    .filter(([key]) => clean(fields[key] || ""))
    .map(([key, index]) => `bib.${index} "${clean(fields[key])}"`);
  if (fields.lang === "fr") criteria.push('bib.language any "fre"');
  return query([...criteria, 'bib.doctype any "a"'].join(" and "), limit);
}
export const searchBnfByAuthor = (name) => query(`bib.author all "${clean(name)}" and bib.doctype any "a"`, 25);
// Les notices écrivent l'ISBN avec des tirets : la recherche « floue » accepte les chiffres seuls (EAN, ISBN 13 ou 10).
export const bnfByIsbn = async (isbn) =>
  (await query(`bib.fuzzyISBN all "${clean(isbn)}" or bib.ean all "${clean(isbn)}"`, 1))[0] || null;
