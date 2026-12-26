(() => {
  /** @type {'film' | 'livre'} */
  let currentUniverse = "film";
  /** @type {any[]} */
  let works = [];
  /** @type {any | null} */
  let activeWork = null;

  const gridEl = document.getElementById("works-grid");
  const scanStatusEl = document.getElementById("scan-status");
  const cameraInput = document.getElementById("photo-camera-input");
  const uploadInput = document.getElementById("photo-upload-input");
  const remindersPanel = document.getElementById("reminders-panel");
  const remindersListEl = document.getElementById("reminders-list");
  const notifBadgeEl = document.getElementById("notif-badge");
  const toastContainer = document.getElementById("toast-container");
  const modalAdd = document.getElementById("modal-add");
  const modalDetail = document.getElementById("modal-detail");
  const addUniverseSelect = document.getElementById("add-universe");
  const tmdbSearchBlock = document.getElementById("tmdb-search-block");
  const tmdbResultsEl = document.getElementById("tmdb-results");
  const booksSearchBlock = document.getElementById("books-search-block");
  const booksResultsEl = document.getElementById("books-results");
  const reflectionsListEl = document.getElementById("reflections-list");
  const coachMessagesEl = document.getElementById("coach-messages");

  function notify(message, isError = false) {
    const el = document.createElement("div");
    el.className = `toast ${isError ? "toast--error" : ""}`;
    el.textContent = message;
    toastContainer.appendChild(el);
    setTimeout(() => el.remove(), 3600);
  }

  function parseMeta(work) {
    try {
      const parsed = work.data_json ? JSON.parse(work.data_json) : {};
      return {
        creators: parsed.creators || {},
        year: parsed.year || "",
        format: parsed.format || "",
        synopsis: parsed.synopsis || "",
      };
    } catch {
      return { creators: {}, year: "", format: "", synopsis: "" };
    }
  }

  async function loadWorks() {
    try {
      const res = await fetch(`/api/works?universe=${currentUniverse}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Erreur chargement D1");
      works = Array.isArray(data) ? data : [];
      renderWorks();
      renderReminders();
    } catch (err) {
      notify(err.message, true);
    }
  }

  function renderWorks() {
    gridEl.innerHTML = "";
    if (!works.length) {
      gridEl.innerHTML = `<p class="muted">Aucune œuvre dans « ${currentUniverse === "film" ? "Films" : "Livres"} ».</p>`;
      return;
    }
    for (const work of works) {
      const { creators, year } = parseMeta(work);
      const creatorLine = [creators.director, creators.author, creators.illustrator].filter(Boolean).join(" · ");
      const progressText = work.total > 0 ? ` · ${work.progress}/${work.total}` : "";
      const card = document.createElement("article");
      card.className = "card";
      card.innerHTML = `
        ${work.poster_url ? `<img class="card__poster" src="${work.poster_url}" alt="${escapeHtml(work.title)}" loading="lazy" />` : `<div class="card__poster"></div>`}
        <div class="card__body">
          <h3 class="card__title">${escapeHtml(work.title)}</h3>
          <p class="card__meta">${year ? `${year} · ` : ""}${work.status}${progressText}</p>
          ${creatorLine ? `<p class="card__meta">${escapeHtml(creatorLine)}</p>` : ""}
        </div>
      `;
      card.addEventListener("click", () => openDetail(work));
      gridEl.appendChild(card);
    }
  }

  // --- Rappels & notifications ---
  function computeReminders() {
    const now = Date.now();
    return works
      .filter((w) => w.status === "en_cours")
      .filter((w) => {
        const updated = Date.parse(w.updated_at || "");
        return Number.isNaN(updated) || now - updated > 3 * 86400 * 1000;
      })
      .map((w) => `Reprendre « ${w.title} » (${w.progress}/${w.total || "?"})`);
  }

  function renderReminders() {
    const items = computeReminders();
    notifBadgeEl.textContent = String(items.length);
    remindersListEl.innerHTML = items.length
      ? items.map((t) => `<li class="reminders__item">${escapeHtml(t)}</li>`).join("")
      : `<li class="muted">Aucun rappel en attente.</li>`;
  }

  document.getElementById("btn-notifications").addEventListener("click", () => {
    remindersPanel.classList.toggle("hidden");
  });

  document.getElementById("btn-enable-push").addEventListener("click", async () => {
    if (!("Notification" in window)) return notify("Notifications non supportées ici", true);
    const perm = await Notification.requestPermission();
    notify(perm === "granted" ? "Alertes navigateur activées" : "Permission refusée", perm !== "granted");
  });

  document.getElementById("btn-trigger-reminders").addEventListener("click", () => {
    const items = computeReminders();
    if (!items.length) return notify("Rien à notifier pour l'instant");
    if ("Notification" in window && Notification.permission === "granted") {
      new Notification("Rémanence — Rappels", { body: items.join("\n") });
    }
    notify(`${items.length} rappel(s) affiché(s)`);
  });

  // --- Prise de photo & upload vers /api/gemini ---
  async function analyzeImageFile(file, sourceLabel) {
    if (!file) return;
    scanStatusEl.textContent = `${sourceLabel} en cours...`;
    try {
      const base64 = await fileToBase64(file);
      const prompt =
        "Identifie l'œuvre principale (livre, BD, film) sur cette image. Réponds UNIQUEMENT en JSON valide : " +
        '{"title":"","universe":"livre|film","year":"","format":"","author":"","director":"","illustrator":"","colorist":"","synopsis":""}';
      const res = await fetch("/api/gemini", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                { text: prompt },
                { inlineData: { mimeType: file.type || "image/jpeg", data: base64 } },
              ],
            },
          ],
        }),
      });
      const data = await res.json();
      const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
      const match = raw.match(/\{[\s\S]*\}/);
      if (!match) throw new Error("Aucune œuvre détectée");
      const info = JSON.parse(match[0]);

      openAddModal({
        universe: info.universe === "film" ? "film" : "livre",
        title: info.title || "",
        year: info.year || "",
        format: info.format || "",
        synopsis: info.synopsis || "",
        creators: {
          director: info.director || "",
          author: info.author || "",
          illustrator: info.illustrator || "",
          colorist: info.colorist || "",
        },
      });
      scanStatusEl.textContent = `Détecté : ${info.title || "œuvre"}.`;
    } catch (err) {
      scanStatusEl.textContent = "";
      notify(err.message, true);
    }
  }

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

  // --- Recherche Films (TMDb) ---
  document.getElementById("btn-tmdb-search").addEventListener("click", async () => {
    const q = document.getElementById("tmdb-query").value.trim();
    if (!q) return;
    tmdbResultsEl.innerHTML = "<li>Recherche...</li>";
    const res = await fetch(`/api/tmdb/search/movie?query=${encodeURIComponent(q)}`);
    const data = await res.json();
    tmdbResultsEl.innerHTML = "";
    for (const movie of (data.results || []).slice(0, 6)) {
      const li = document.createElement("li");
      const year = (movie.release_date || "").slice(0, 4);
      li.textContent = `${movie.title}${year ? ` (${year})` : ""}`;
      li.addEventListener("click", () => {
        document.getElementById("work-title").value = movie.title;
        document.getElementById("work-year").value = year;
        document.getElementById("work-synopsis").value = movie.overview || "";
        document.getElementById("work-tmdb-id").value = movie.id;
        document.getElementById("work-tmdb-url").value = `https://www.themoviedb.org/movie/${movie.id}`;
        document.getElementById("work-poster-url").value = movie.poster_path
          ? `https://image.tmdb.org/t/p/w500${movie.poster_path}`
          : "";
        tmdbResultsEl.innerHTML = "";
      });
      tmdbResultsEl.appendChild(li);
    }
  });

  // --- Recherche Livres (Open Library) ---
  document.getElementById("btn-books-search").addEventListener("click", async () => {
    const q = document.getElementById("books-query").value.trim();
    if (!q) return;
    booksResultsEl.innerHTML = "<li>Recherche...</li>";
    try {
      const res = await fetch(`/api/books/search?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Erreur recherche livres");

      booksResultsEl.innerHTML = "";
      if (!data.results?.length) {
        booksResultsEl.innerHTML = "<li>Aucun résultat.</li>";
        return;
      }

      for (const book of data.results) {
        const li = document.createElement("li");
        const meta = [book.author, book.year].filter(Boolean).join(" · ");
        li.textContent = meta ? `${book.title} (${meta})` : book.title;
        li.addEventListener("click", () => {
          document.getElementById("work-title").value = book.title;
          document.getElementById("creator-author").value = book.author || "";
          document.getElementById("work-year").value = book.year || "";
          document.getElementById("work-total").value = book.pages || 0;
          document.getElementById("work-poster-url").value = book.posterUrl || "";
          document.getElementById("work-tmdb-url").value = book.sourceUrl || "";
          booksResultsEl.innerHTML = "";
        });
        booksResultsEl.appendChild(li);
      }
    } catch (err) {
      booksResultsEl.innerHTML = "";
      notify(err.message, true);
    }
  });

  // --- Sauvegarde D1 ---
  async function saveWork(payload) {
    const res = await fetch("/api/works", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error || "Échec sauvegarde D1");
    return data;
  }

  document.getElementById("form-add-work").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const payload = {
        id: document.getElementById("work-id").value || undefined,
        universe: addUniverseSelect.value,
        title: document.getElementById("work-title").value.trim(),
        year: document.getElementById("work-year").value.trim(),
        format: document.getElementById("work-format").value.trim(),
        synopsis: document.getElementById("work-synopsis").value.trim(),
        status: document.getElementById("work-status").value,
        progress: Number(document.getElementById("work-progress").value) || 0,
        total: Number(document.getElementById("work-total").value) || 0,
        tmdbId: Number(document.getElementById("work-tmdb-id").value) || null,
        tmdbUrl: document.getElementById("work-tmdb-url").value || null,
        posterUrl: document.getElementById("work-poster-url").value || null,
        creators: {
          director: document.getElementById("creator-director").value.trim(),
          author: document.getElementById("creator-author").value.trim(),
          illustrator: document.getElementById("creator-illustrator").value.trim(),
          colorist: document.getElementById("creator-colorist").value.trim(),
        },
      };
      await saveWork(payload);
      currentUniverse = payload.universe;
      syncTabs();
      modalAdd.close();
      notify("Œuvre enregistrée dans D1");
      await loadWorks();
    } catch (err) {
      notify(err.message, true);
    }
  });

  // --- Détail & Fiche technique ---
  async function openDetail(work) {
    activeWork = work;
    const meta = parseMeta(work);
    document.getElementById("detail-title").textContent = work.title;
    document.getElementById("detail-meta").textContent = `${work.universe === "film" ? "Film" : "Livre"} · ${work.status}`;

    const rows = [
      ["Année", meta.year || "—"],
      ["Format", meta.format || "—"],
      ["Réalisateur", meta.creators.director || "—"],
      ["Auteur", meta.creators.author || "—"],
      ["Illustrateur", meta.creators.illustrator || "—"],
      ["Coloriste", meta.creators.colorist || "—"],
      [
        "Source",
        work.tmdb_url
          ? `<a href="${work.tmdb_url}" target="_blank" rel="noopener">${work.universe === "film" ? "Fiche TMDb" : "Fiche Open Library"}</a>`
          : "Saisie / Photo",
      ],
    ];

    document.getElementById("detail-sheet").innerHTML = `
      ${rows.map(([k, v]) => `<div><strong>${k} :</strong> ${v}</div>`).join("")}
      ${meta.synopsis ? `<p class="tech-sheet__synopsis">${escapeHtml(meta.synopsis)}</p>` : ""}
    `;

    document.getElementById("quick-status").value = work.status || "en_cours";
    document.getElementById("quick-progress").value = work.progress || 0;
    document.getElementById("quick-total").textContent = String(work.total || 0);

    modalDetail.showModal();
    await Promise.all([loadReflections(work.id), loadCoach(work.id)]);
  }

  document.getElementById("form-quick-progress").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!activeWork) return;
    const meta = parseMeta(activeWork);
    const updated = {
      id: activeWork.id,
      universe: activeWork.universe,
      title: activeWork.title,
      status: document.getElementById("quick-status").value,
      progress: Number(document.getElementById("quick-progress").value) || 0,
      total: Number(activeWork.total) || 0,
      tmdbId: activeWork.tmdb_id,
      tmdbUrl: activeWork.tmdb_url,
      posterUrl: activeWork.poster_url,
      year: meta.year,
      format: meta.format,
      synopsis: meta.synopsis,
      creators: meta.creators,
    };
    try {
      await saveWork(updated);
      activeWork = { ...activeWork, status: updated.status, progress: updated.progress };
      notify("Progression mise à jour");
      await loadWorks();
    } catch (err) {
      notify(err.message, true);
    }
  });

  document.getElementById("btn-edit-work").addEventListener("click", () => {
    if (!activeWork) return;
    const meta = parseMeta(activeWork);
    modalDetail.close();
    openAddModal({
      id: activeWork.id,
      universe: activeWork.universe,
      title: activeWork.title,
      status: activeWork.status,
      progress: activeWork.progress,
      total: activeWork.total,
      tmdbId: activeWork.tmdb_id,
      tmdbUrl: activeWork.tmdb_url,
      posterUrl: activeWork.poster_url,
      ...meta,
    });
  });

  document.getElementById("btn-delete-work").addEventListener("click", async () => {
    if (!activeWork || !confirm(`Supprimer « ${activeWork.title} » ?`)) return;
    await fetch(`/api/works?id=${encodeURIComponent(activeWork.id)}`, { method: "DELETE" });
    modalDetail.close();
    activeWork = null;
    notify("Œuvre supprimée");
    await loadWorks();
  });

  // --- Réflexions ---
  async function loadReflections(workId) {
    const res = await fetch(`/api/reflections?workId=${encodeURIComponent(workId)}`);
    const notes = await res.json();
    reflectionsListEl.innerHTML = "";
    for (const note of notes) {
      const li = document.createElement("li");
      li.className = "note";
      li.innerHTML = `<span>${escapeHtml(note.content)}</span>`;
      const btn = document.createElement("button");
      btn.className = "btn btn--ghost";
      btn.textContent = "✕";
      btn.addEventListener("click", async () => {
        await fetch(`/api/reflections?id=${encodeURIComponent(note.id)}`, { method: "DELETE" });
        await loadReflections(workId);
      });
      li.appendChild(btn);
      reflectionsListEl.appendChild(li);
    }
  }

  document.getElementById("form-reflection").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!activeWork) return;
    const input = document.getElementById("reflection-content");
    const content = input.value.trim();
    if (!content) return;
    await fetch("/api/reflections", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workId: activeWork.id, content }),
    });
    input.value = "";
    notify("Réflexion enregistrée");
    await loadReflections(activeWork.id);
  });

  // --- Coach Gemini cadré ---
  async function loadCoach(workId) {
    const res = await fetch(`/api/coach?workId=${encodeURIComponent(workId)}`);
    const messages = await res.json();
    coachMessagesEl.innerHTML = "";
    for (const m of messages) appendCoachBubble(m.role, m.content);
  }

  function appendCoachBubble(role, text) {
    const div = document.createElement("div");
    div.className = `msg msg--${role === "user" ? "user" : "model"}`;
    div.textContent = text;
    coachMessagesEl.appendChild(div);
    coachMessagesEl.scrollTop = coachMessagesEl.scrollHeight;
  }

  document.getElementById("form-coach").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!activeWork) return;
    const input = document.getElementById("coach-input");
    const text = input.value.trim();
    if (!text) return;
    input.value = "";

    appendCoachBubble("user", text);
    await fetch("/api/coach", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workId: activeWork.id, role: "user", content: text }),
    });

    const guard =
      `Règle absolue : AUCUN spoil au-delà de la progression ${activeWork.progress}/${activeWork.total || "?"}. ` +
      `Tu es un coach philosophique et critique pour "${activeWork.title}" (${activeWork.universe}). ` +
      `Réponds brièvement, mets à l'épreuve les hypothèses de l'utilisateur et conclus par une question maïeutique.`;

    const res = await fetch("/api/gemini", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: `${guard}\n\nQuestion : ${text}` }] }] }),
    });
    const data = await res.json();
    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text || `Erreur : ${data?.error?.message || "réponse vide"}`;

    appendCoachBubble("model", reply);
    await fetch("/api/coach", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workId: activeWork.id, role: "model", content: reply }),
    });
  });

  document.getElementById("btn-clear-coach").addEventListener("click", async () => {
    if (!activeWork) return;
    await fetch(`/api/coach?workId=${encodeURIComponent(activeWork.id)}`, { method: "DELETE" });
    coachMessagesEl.innerHTML = "";
    notify("Historique du coach effacé");
  });

  // --- Helpers ---
  function toggleSearchBlocks() {
    const isFilm = addUniverseSelect.value === "film";
    tmdbSearchBlock.classList.toggle("hidden", !isFilm);
    booksSearchBlock.classList.toggle("hidden", isFilm);
  }

  function openAddModal(data = {}) {
    document.getElementById("form-add-work").reset();
    document.getElementById("modal-add-title").textContent = data.id ? "Modifier l'œuvre" : "Ajouter une œuvre";
    document.getElementById("work-id").value = data.id || "";
    addUniverseSelect.value = data.universe || currentUniverse;
    toggleSearchBlocks();
    document.getElementById("work-title").value = data.title || "";
    document.getElementById("work-year").value = data.year || "";
    document.getElementB
