// Onglet « En cours » vide : au lieu d'un écran blanc, de quoi repartir.
import { start as startWork } from "../../js/actions/works.js";
import { icon } from "../../js/core/icons.js";
import { fetchJson } from "../../js/data/api.js";
import { cameraInput, gridEl } from "../../js/core/dom.js";
import { askCoach } from "../ia/coach.js";
import { openDetail } from "../fiche/detail.js";
import { followUp } from "../app/cheer.js";
import { talkAbout } from "../fiche/finished.js";
import { openAddModal } from "../ajout/form.js";
import { loadWorks } from "./library.js";
import { state } from "../../js/core/state.js";
import { notify } from "../../ui/messages.js";
import { escapeHtml, formatDate, parseMeta } from "../../js/core/utils.js";

const DAY = 86400 * 1000;

function element(tag, className, html = "") {
  const node = document.createElement(tag);
  node.className = className;
  node.innerHTML = html;
  return node;
}

function button(label, onClick, className = "btn") {
  const node = element("button", className);
  node.type = "button";
  node.innerHTML = label; // libellés fixes de cette page, avec leur icône
  node.addEventListener("click", onClick);
  return node;
}

const poster = (work) =>
  work.poster_url
    ? `<img class="home__poster" src="${escapeHtml(work.poster_url)}" alt="" />`
    : `<div class="home__poster"></div>`;

function workRow(work, actionLabel, onAction) {
  const { creators, year } = parseMeta(work);
  const by = creators.author || creators.director;
  const row = element("div", "home__row");
  row.innerHTML = `${poster(work)}<button type="button" class="home__title"><strong>${escapeHtml(work.title)}</strong>
    <span class="muted">${escapeHtml([by, year].filter(Boolean).join(" · "))}</span></button>`;
  row.querySelector(".home__title").addEventListener("click", () => openDetail(work));
  row.appendChild(button(actionLabel, onAction, "btn btn--primary"));
  return row;
}

async function start(work, row) {
  for (const b of row.querySelectorAll("button")) b.disabled = true;
  try {
    const { work: started } = await startWork(work);
    notify(`« ${work.title} » est en cours`);
    followUp(started, work)?.();
    await loadWorks();
  } catch (err) {
    for (const b of row.querySelectorAll("button")) b.disabled = false;
    notify(err.message, true);
  }
}

function startSection(list) {
  const film = state.universe === "film";
  const section = element(
    "section",
    "home__block",
    `<h2 class="home__heading">${film ? "Qu'est-ce que tu regardes ?" : "Qu'est-ce que tu commences ?"}</h2>`
  );
  if (list.length) {
    for (const work of list) {
      const row = workRow(work, "Commencer", () => start(work, row));
      section.appendChild(row);
    }
    return section;
  }
  const actions = element("div", "home__actions");
  actions.append(
    button(`${icon("camera", true)} Prendre une photo`, () => cameraInput.click()),
    button(`${icon("search", true)} Rechercher un ${state.universe === "film" ? "film" : "livre"}`, () =>
      openAddModal({ universe: state.universe, status: "en_cours", searchFirst: true })
    ),
    button(
      `${icon("sparkle", true)} Me proposer`,
      () => {
        document.querySelector('.subtabs__btn[data-view="a_voir"]').click();
        document.getElementById("btn-reco").click();
      },
      "btn btn--ai"
    )
  );
  section.appendChild(actions);
  return section;
}

// Une note d'au moins une semaine si possible ; elle change chaque jour.
async function addOldNote(container, universe) {
  const notes = await fetchJson("/api/reflections");
  const mine = notes.filter((n) => n.universe === universe);
  const old = mine.filter((n) => Date.now() - Date.parse(`${n.created_at.replace(" ", "T")}Z`) > 7 * DAY);
  const pool = old.length ? old : mine;
  if (!pool.length || !container.isConnected) return;
  const note = pool[Math.floor(Date.now() / DAY) % pool.length];
  const work = state.allWorks.find((w) => w.id === note.work_id);
  if (!work || work.status === "a_voir") return;
  const section = element("section", "home__block", `<h2 class="home__heading">Tu avais noté</h2>`);
  const card = element("div", "home__note");
  card.innerHTML = `${poster(work)}<button type="button" class="home__title"><span>${escapeHtml(note.content)}</span>
    <span class="muted">${escapeHtml(note.title)} · ${escapeHtml(formatDate(note.created_at))}</span></button>`;
  card.querySelector(".home__title").addEventListener("click", () => openDetail(work, "reflexions"));
  // Ouvre la fiche sur le coach et lui soumet la note ; la règle anti-spoil reste celle de l'œuvre.
  const talk = button(
    "En parler",
    async () => {
      talk.disabled = true;
      await openDetail(work, "coach");
      talk.disabled = false;
      askCoach(`Débattons de cette note que j'avais prise : « ${note.content} »`);
    },
    "btn btn--primary"
  );
  if (!note.private) card.appendChild(talk);
  section.appendChild(card);
  container.appendChild(section);
}

export function renderHome() {
  const universe = state.universe;
  const mine = state.allWorks.filter((w) => w.universe === universe);
  const container = element("div", "home");
  container.appendChild(startSection(mine.filter((w) => w.status === "a_voir").slice(0, 3)));

  // La liste arrive triée de la plus récente à la plus ancienne.
  const last = mine.find((w) => w.status === "termine");
  if (last) {
    const heading = universe === "film" ? "Dernier film vu" : "Dernier livre terminé";
    const section = element("section", "home__block", `<h2 class="home__heading">${heading}</h2>`);
    section.appendChild(workRow(last, "En parler", () => talkAbout(last)));
    container.appendChild(section);
  }

  gridEl.appendChild(container);
  // Complément facultatif : un échec ne doit pas gêner le reste de l'écran.
  addOldNote(container, universe).catch(() => {});
}
