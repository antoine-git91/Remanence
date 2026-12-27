// Profil et rappels sont des pages : sans onglets, avec retour (bouton ou touche « retour » du téléphone).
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
  if (state.page) history.replaceState({ page }, "");
  else history.pushState({ page }, "");
  show(page);
}

export function closePage() {
  if (!state.page) return;
  if (history.state?.page) history.back();
  else show("");
}

window.addEventListener("popstate", () => show(history.state?.page || ""));
document.getElementById("btn-profile").addEventListener("click", () => openPage("profile"));
document.getElementById("btn-notifications").addEventListener("click", () => openPage("notifications"));
document.getElementById("btn-page-back").addEventListener("click", closePage);
