(() => {
  /** @type {'all' | 'film' | 'livre'} */
  let currentUniverse = "all";
  /** @type {any[]} */
  let works = [];
  /** @type {any | null} */
  let activeWork = null;

  const gridEl = document.getElementById("works-grid");
  const modalAdd = document.getElementById("modal-add");
  const modalDetail = document.getElementById("modal-detail");
  const addUniverseSelect = document.getElementById("add-universe");
  const tmdbSearchBlock = document.getElementById("tmdb-search-block");
  const tmdbResultsEl = document.getElementById("tmdb-results");
  const reflectionsListEl = document.getElementById("reflections-list");
  const coachMessagesEl = document.getElementById("coach-messages");

  // --- Chargement des œuvres ---
  async function loadWorks() {
    const query = currentUniverse === "all" ? "" : `?universe=${currentUniverse}`;
    const res = await fetch(`/api/works${query}`);
    works = await res.json();
    renderWorks();
  }

  function renderWorks() {
    gridEl.innerHTML = "";
    if (!works.length) {
      gridEl.innerHTML = `<p class="muted">Aucune œuvre pour le moment. Clique sur « + Ajouter ».</p>`;
      return;
    }
    for (const work of works) {
      const card = document.createElement("article");
      card.className = "card";
      const img = work.poster_url
        ? `<img class="card__poster" src="${work.poster_url}" alt="${escapeHtml(work.title)}" loading="lazy" />`
        : `<div class="card__poster"></div>`;
      const progressText = work.total > 0 ? ` · ${work.progress}/${work.total}` : "";
      card.innerHTML = `
        ${img}
        <div class="card__body">
          <h3 class="card__title">${escapeHtml(work.title)}</h3>
          <p class="card__meta">${work.universe === "film" ? "Film" : "Livre"} · ${work.status}${progressText}</p>
        </div>
      `;
      card.addEventListener("click", () => openDetail(work));
      gridEl.appendChild(card);
    }
  }

  // --- Recherche TMDb ---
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

  // --- Ajouter une œuvre ---
  document.getElementById("form-add-work").addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
      universe: addUniverseSelect.value,
      title: document.getElementById("work-title").value.trim(),
      status: document.getElementById("work-status").value,
      progress: Number(document.getElementById("work-progress").value) || 0,
      total: Number(document.getElementById("work-total").value) || 0,
      tmdbId: Number(document.getElementById("work-tmdb-id").value) || null,
      tmdbUrl: document.getElementById("work-tmdb-url").value || null,
      posterUrl: document.getElementById("work-poster-url").value || null,
    };
    await fetch("/api/works", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    e.target.reset();
    document.getElementById("work-tmdb-id").value = "";
    document.getElementById("work-tmdb-url").value = "";
    document.getElementById("work-poster-url").value = "";
    modalAdd.close();
    await loadWorks();
  });

  // --- Détail d'une œuvre ---
  async function openDetail(work) {
    activeWork = work;
    document.getElementById("detail-title").textContent = work.title;
    document.getElementById("detail-meta").textContent =
      `${work.universe === "film" ? "Film" : "Livre"} · ${work.status}`;
    modalDetail.showModal();
    await Promise.all([loadReflections(work.id), loadCoach(work.id)]);
  }

  document.getElementById("btn-delete-work").addEventListener("click", async () => {
    if (!activeWork || !confirm(`Supprimer « ${activeWork.title} » ?`)) return;
    await fetch(`/api/works?id=${encodeURIComponent(activeWork.id)}`, { method: "DELETE" });
    modalDetail.close();
    activeWork = null;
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
    await loadReflections(activeWork.id);
  });

  // --- Coach Gemini ---
  async function loadCoach(workId) {
    const res = await fetch(`/api/coach?workId=${encodeURIComponent(workId)}`);
    const messages = await res.json();
    coachMessagesEl.innerHTML = "";
    for (const m of messages) {
      appendCoachBubble(m.role, m.content);
    }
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

    const systemPrompt = `Tu es un tuteur littéraire et philosophique exigeant pour l'œuvre "${activeWork.title}" (${activeWork.universe}). Ne spoile jamais la suite (progression : ${activeWork.progress}/${activeWork.total}). Pose une question maïeutique courte ou propose une piste d'analyse conceptuelle.`;
    const res = await fetch("/api/gemini", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: `${systemPrompt}\n\nMessage de l'utilisateur : ${text}` }] }],
      }),
    });
    const data = await res.json();
    const reply =
      data?.candidates?.[0]?.content?.parts?.[0]?.text ||
      `Erreur API Gemini : ${data?.error?.message || "réponse vide"}`;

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
  });

  // --- Navigation & UI ---
  document.querySelectorAll(".tabs__btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tabs__btn").forEach((b) => b.classList.remove("tabs__btn--active"));
      btn.classList.add("tabs__btn--active");
      currentUniverse = btn.dataset.universe;
      loadWorks();
    });
  });

  document.getElementById("btn-open-add").addEventListener("click", () => modalAdd.showModal());
  addUniverseSelect.addEventListener("change", () => {
    tmdbSearchBlock.style.display = addUniverseSelect.value === "film" ? "flex" : "none";
  });

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));
  }

  loadWorks();
})();
