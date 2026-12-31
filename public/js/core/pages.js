// Profil, réglages et rappels sont des pages : sans onglets, avec retour (bouton ou touche « retour » du téléphone).
// Les réglages s'ouvrent par-dessus le profil : la touche « retour » du téléphone y ramène.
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
  // La profondeur dit de combien remonter pour retrouver la liste, même après un rechargement.
  const depth = history.state?.depth || 0;
  if (page === "settings" || page === "journal") history.pushState({ page, from: state.page, depth: depth + 1 }, "");
  else if (page === "profile" && from === "profile") return history.back();
  else if (state.page) history.replaceState({ page, from, depth }, "");
  else history.pushState({ page, depth: depth + 1 }, "");
  show(page);
}

// Le bouton de l'appli ramène d'un coup à la liste ; la touche « retour » du téléphone reste pas à pas.
export function closePage() {
  if (!state.page) return;
  const depth = history.state?.depth;
  if (depth) history.go(-depth);
  else show("");
}

window.addEventListener("popstate", () => show(history.state?.page || ""));
document.getElementById("btn-profile").addEventListener("click", () => openPage("profile"));
document.getElementById("btn-notifications").addEventListener("click", () => openPage("notifications"));
// Retour depuis ce qui est rangé sous le profil, ou depuis les rappels.
document.getElementById("btn-page-back").addEventListener("click", () => history.back());
