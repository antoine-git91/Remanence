// Le menu : la barre du bas (Films, +, Livres, Profil), le bouton IA, la cloche et les trois états sous le titre.
// Il ne connaît ni les œuvres ni l'API : chacun lui dit quoi faire au toucher (onMenu) et il montre où l'on est (showMenu).
import { setAddAway } from "./menu-add.js";

const el = (id) => document.getElementById(id);
const VIEWS = ["a_voir", "en_cours", "termine"];
const universes = document.querySelectorAll(".tabs__btn");
const views = document.querySelectorAll(".subtabs__btn");
const strip = document.querySelector(".subtabs");
const add = el("btn-open-add");
const profile = el("btn-profile");
const bell = el("btn-notifications");

// universe(clé), view(clé), add(), ai(), profile(), bell()
const actions = {};
export const onMenu = (handlers) => Object.assign(actions, handlers);

for (const button of universes) button.addEventListener("click", () => actions.universe(button.dataset.universe));
for (const button of views) button.addEventListener("click", () => actions.view(button.dataset.view));
add.addEventListener("click", () => actions.add());
el("btn-ai").addEventListener("click", () => actions.ai());
profile.addEventListener("click", () => actions.profile());
bell.addEventListener("click", () => actions.bell());

// Aller quelque part depuis ailleurs, comme si l'on avait touché le menu.
export function goTo({ universe, view }) {
  if (universe) actions.universe(universe);
  if (view) actions.view(view);
}

// Le repère sous l'état actif : 0, 1 ou 2, et les positions entre les deux pendant un glissement.
export const placeView = (position) => strip.style.setProperty("--pos", String(position));
export const dragViews = (dragging) => strip.classList.toggle("subtabs--drag", dragging);

// `page` : vide sur la liste, sinon le nom de la page ouverte ; `onProfile` allume le bouton Profil.
export function showMenu({ universe, view, page, onProfile, addLabel }) {
  placeView(Math.max(0, VIEWS.indexOf(view)));
  for (const button of universes) button.classList.toggle("tabs__btn--active", !page && button.dataset.universe === universe);
  for (const button of views) button.classList.toggle("subtabs__btn--active", button.dataset.view === view);
  setAddAway(Boolean(page));
  add.setAttribute("aria-label", addLabel);
  profile.setAttribute("aria-pressed", String(onProfile));
  bell.setAttribute("aria-pressed", String(page === "notifications"));
}

export const showBell = (visible) => bell.classList.toggle("hidden", !visible);
export const nameProfile = (name) => profile.setAttribute("aria-label", `Profil de ${name}`);
