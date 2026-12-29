// Profil, réglages et rappels sont des pages : sans onglets, avec retour (bouton ou touche « retour » du téléphone).
// Les réglages s'ouvrent par-dessus le profil : le retour y ramène.
import { state } from "./state.js";

let onChange = () => {};
export const onPageChange = (callback) => (onChange = callback);

function show(page) {
  state.page = page;
  onChange();
  window.scrollTo(0, 0);
}

export function openPage(page) {
  if (state.page === page) return closePage();
  const from = history.state?.from;
  if (page === "settings") history.pushState({ page, from: state.page }, "");
  else if (page === "profile" && from === "profile") return history.back();
  else if (state.page) history.replaceState({ page, from }, "");
  else history.pushState({ page }, "");
  show(page);
}

export function closePage() {
  if (!state.page) return;
  if (history.state?.page) history.back();
  else show("");
}

// Depuis la barre du bas : revenir à la liste, même à deux pages de profondeur.
export function goHome() {
  if (state.page === "settings" && history.state?.from === "profile") history.go(-2);
  else closePage();
}

window.addEventListener("popstate", () => show(history.state?.page || ""));
document.getElementById("btn-profile").addEventListener("click", () => openPage("profile"));
document.getElementById("btn-notifications").addEventListener("click", () => openPage("notifications"));
document.getElementById("btn-page-back").addEventListener("click", closePage);
