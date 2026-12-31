// « Je l'ai maintenant » : un clic, et un petit dessin qui confirme.
import { setOwned } from "../../js/data/api.js";
import { loadWorks } from "../liste/library.js";
import { state } from "../../js/core/state.js";
import { notify } from "../../ui/messages.js";

export function ownedLink(work) {
  const box = document.createElement("div");
  box.className = "owned-now";
  box.dataset.tone = work.universe;
  box.innerHTML = `<button type="button" id="btn-owned" class="linkish">✓ Je l'ai maintenant</button>`;
  const button = box.firstElementChild;
  button.addEventListener("click", async () => {
    button.disabled = true;
    try {
      await setOwned([work.id], true);
    } catch (err) {
      button.disabled = false;
      return notify(err.message, true);
    }
    if (state.activeWork?.id === work.id) {
      state.activeWork = { ...state.activeWork, data_json: JSON.stringify({ ...JSON.parse(state.activeWork.data_json || "{}"), owned: true }) };
    }
    celebrate(box);
    await loadWorks();
  });
  return box;
}

// Le lien s'efface vers le milieu, le cercle puis la coche se dessinent, un rebond, et tout se referme.
function celebrate(box) {
  const shop = box.parentElement.querySelector(":scope > .shop__open");
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    shop?.classList.add("hidden");
    box.remove();
    return notify("Ajouté chez toi");
  }
  const link = box.firstElementChild;
  box.insertAdjacentHTML("beforeend", `<span class="owned-done" role="status">
    <span class="owned-done__mark"><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15" pathLength="100" transform="rotate(-90 18 18)"/><path d="M11 18.5l5 5 9.5-10" pathLength="100"/></svg></span>
    <span class="owned-done__text">Ajouté chez toi</span></span>`);
  const done = box.lastElementChild;
  const [mark, text] = done.children;
  const run = (el, frames, delay, duration, easing = "ease") => el.animate(frames, { delay, duration, easing, fill: "both" });
  const fold = [{ clipPath: "inset(-20px 0%)", opacity: 1 }, { clipPath: "inset(-20px 50%)", opacity: 0 }];
  // Le cercle se dessine au milieu, puis se décale pour laisser la place au texte.
  const middle = `translateX(${(text.offsetWidth + 10) / 2}px)`;
  run(link, fold, 0, 220, "ease-in");
  run(done, [{ visibility: "hidden" }, { visibility: "visible" }], 200, 1);
  run(done.querySelector("circle"), [{ strokeDashoffset: 100 }, { strokeDashoffset: 0 }], 220, 380, "ease-in-out");
  run(done.querySelector("path"), [{ strokeDashoffset: 100 }, { strokeDashoffset: 0 }], 580, 220, "ease-out");
  run(mark.firstElementChild, [
    { transform: "translateY(0) scale(1)" },
    { transform: "translateY(-9px) scale(1.18)", offset: 0.35 },
    { transform: "translateY(0) scale(0.94)", offset: 0.65 },
    { transform: "translateY(-3px) scale(1.03)", offset: 0.82 },
    { transform: "translateY(0) scale(1)" },
  ], 800, 450, "ease-out");
  run(mark, [{ transform: middle }, { transform: "translateX(0)" }], 820, 200, "ease-out");
  run(text, [{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "translateY(0)" }], 1020, 230, "ease-out");
  if (shop) shop.animate(fold, { delay: 2100, duration: 250, easing: "ease-in", fill: "forwards" });
  done.animate(fold, { delay: 2100, duration: 250, easing: "ease-in", fill: "forwards" }).finished.then(() => {
    shop?.classList.add("hidden");
    box.remove();
  });
}
