// Relais vers Wikipédia : en français, puis en anglais si l'article manque ou reste maigre.
const AGENT = "Remanence/1.0 (https://remanence-back.louchardantoine.workers.dev)";
const SHORT = 1500;
const LIMIT = 12000;

const words = (text) => String(text).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

async function ask(lang, params) {
  const url = new URL(`https://${lang}.wikipedia.org/w/api.php`);
  for (const [name, value] of Object.entries({ action: "query", format: "json", formatversion: "2", ...params })) url.searchParams.set(name, value);
  const res = await fetch(url.toString(), { headers: { "User-Agent": AGENT } });
  if (!res.ok) throw new Error("Wikipédia indisponible");
  return (await res.json()).query;
}

// L'article dont le titre contient le nom cherché : mieux vaut rien qu'un autre sujet.
async function find(lang, name, hint) {
  const found = await ask(lang, { list: "search", srsearch: `${name} ${hint}`.trim(), srlimit: "5" });
  const wanted = words(name);
  return (found?.search || []).find((r) => words(r.title).includes(wanted) || wanted.includes(words(r.title.replace(/\(.*\)/, ""))))?.title || "";
}

// `intro` : le début de l'article seulement, qui ne raconte pas la fin.
async function read(lang, title, intro) {
  const params = { prop: "extracts|info|langlinks", titles: title, explaintext: "1", inprop: "url", lllang: "en", redirects: "1" };
  if (intro) params.exintro = "1";
  const page = (await ask(lang, params))?.pages?.[0];
  if (!page?.extract) return null;
  return { title: page.title, url: page.fullurl, text: page.extract.slice(0, LIMIT), english: page.langlinks?.[0]?.title || "" };
}

export async function wiki(url) {
  const value = (name) => (url.searchParams.get(name) || "").trim().slice(0, 100);
  const [name, hint, intro] = [value("q"), value("hint"), url.searchParams.get("intro") === "1"];
  if (!name) return Response.json({ error: "Paramètre q manquant" }, { status: 400 });
  try {
    const title = await find("fr", name, hint);
    let page = title ? await read("fr", title, intro) : null;
    if (!page || (!intro && page.text.length < SHORT)) {
      const other = page?.english || (await find("en", name, hint));
      const english = other ? await read("en", other, intro) : null;
      if (english && english.text.length > (page?.text.length || 0)) page = english;
    }
    if (!page) return Response.json({ found: false });
    return Response.json({ found: true, title: page.title, url: page.url, text: page.text });
  } catch (err) {
    return Response.json({ error: err.message }, { status: 502 });
  }
}
