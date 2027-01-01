// Appels au worker.

export async function readJsonSafe(res) {
  const text = await res.text();
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return { error: text || `Erreur HTTP ${res.status}` };
  }
}

export async function fetchJson(url, options) {
  const res = await fetch(url, options);
  const data = await readJsonSafe(res);
  if (!res.ok) throw new Error(data?.error?.message || data?.error || `Erreur HTTP ${res.status}`);
  return data;
}

// --- Sauvegarde D1 ---
export async function saveWork(payload) {
  const res = await fetch("/api/works", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await readJsonSafe(res);
  if (!res.ok) throw new Error(data?.error || "Échec sauvegarde D1");
  return data;
}

// « Chez moi » : une ou plusieurs œuvres d'un coup.
export function setOwned(ids, owned) {
  return fetchJson("/api/works/owned", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids, owned }) });
}

export function saveAbout(id, about) {
  return fetchJson("/api/works/about", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, about }) });
}

export async function deleteWork(id) {
  const res = await fetch(`/api/works?id=${encodeURIComponent(id)}`, { method: "DELETE" });
  const data = await readJsonSafe(res);
  if (!res.ok) throw new Error(data?.error || "Erreur suppression");
}
