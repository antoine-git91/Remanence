// Messages affichés en bas de l'écran.
import { toastContainer } from "../js/core/dom.js";

export function notify(message, isError = false) {
  const el = document.createElement("div");
  el.className = `toast ${isError ? "toast--error" : ""}`;
  el.textContent = message;
  toastContainer.appendChild(el);
  // Rouvrir le popover le replace au-dessus des fenêtres modales.
  if (toastContainer.showPopover) {
    if (toastContainer.matches(":popover-open")) toastContainer.hidePopover();
    toastContainer.showPopover();
  }
  setTimeout(() => el.remove(), 3600);
}
