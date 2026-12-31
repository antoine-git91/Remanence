// Le composant « fenêtre » : une fenêtre du bas, sa poignée et ses gestes.
// Toute <dialog class="modal sheet"> l'est d'office ; son style est dans sheet.css.
// On la baisse par la poignée, par son titre, par son contenu quand il est en haut, ou en touchant à côté.
// Pour la retenir (saisie en cours), annuler l'événement « sheet-dismiss ».
const ENOUGH = 90;
let drag = null;

// La fenêtre finit sa descente et le voile s'efface avec elle, avant de se fermer.
const LEAVE = 220;
export function lower(sheet, done = () => {}) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    sheet.close();
    return done();
  }
  if (sheet.classList.contains("sheet--leaving")) return;
  sheet.classList.add("sheet--leaving");
  sheet.style.transition = `translate ${LEAVE}ms ease-in`;
  sheet.style.translate = "0 100%";
  setTimeout(() => {
    sheet.close();
    sheet.classList.remove("sheet--leaving");
    sheet.style.transition = sheet.style.translate = "";
    sheet.style.removeProperty("--dim");
    done();
  }, LEAVE);
}

function dismiss(sheet) {
  // La fenêtre peut vouloir rester (modification en cours) : elle remonte.
  if (!sheet.dispatchEvent(new CustomEvent("sheet-dismiss", { cancelable: true }))) {
    // Retenue elle remonte, sauf si elle a lancé elle-même sa descente.
    return sheet.classList.contains("sheet--leaving") ? undefined : settle(sheet, false);
  }
  lower(sheet);
}

// Pendant qu'on tire, le voile s'éclaircit à mesure.
function follow(sheet, by) {
  sheet.style.transition = "none";
  sheet.style.translate = `0 ${by}px`;
  sheet.style.setProperty("--dim", String(Math.max(0.3, 1 - by / sheet.offsetHeight)));
}

function settle(sheet, gone) {
  if (gone) return dismiss(sheet);
  // Lâchée trop tôt, elle remonte.
  sheet.style.transition = "translate 0.18s ease-out";
  sheet.style.translate = "";
  sheet.style.removeProperty("--dim");
}

// La poignée est dessinée au-dessus de la fenêtre : un appui là vise la fenêtre elle-même.
function onHandle(e) {
  if (!e.target.matches?.("dialog.sheet")) return false;
  const box = e.target.getBoundingClientRect();
  return e.clientY < box.top && e.clientY > box.top - 28 && Math.abs(e.clientX - box.left - box.width / 2) < 48;
}

document.addEventListener("pointerdown", (e) => {
  const head = e.target.closest("dialog.sheet .sheet__head");
  if (!onHandle(e) && (!head || e.target.closest("button"))) return;
  const holder = head || e.target;
  holder.setPointerCapture(e.pointerId);
  drag = { sheet: holder.closest("dialog"), from: e.clientY, by: 0 };
});

document.addEventListener("pointermove", (e) => {
  if (!drag) return;
  drag.by = Math.max(0, e.clientY - drag.from);
  follow(drag.sheet, drag.by);
});

function release(e) {
  if (!drag) return;
  const { sheet, by } = drag;
  drag = null;
  settle(sheet, by > ENOUGH && e.type === "pointerup");
}
document.addEventListener("pointerup", release);
document.addEventListener("pointercancel", release);

// La fenêtre se tire aussi par son contenu, quand tout ce qui défile sous le doigt est revenu en haut.
const scrolled = (node, sheet) => {
  for (; node && node !== sheet; node = node.parentElement) if (node.scrollTop > 0) return true;
  return sheet.scrollTop > 0;
};
let pull = null;
document.addEventListener("touchstart", (e) => {
  const sheet = e.target.closest?.("dialog.sheet");
  if (!sheet || e.touches.length > 1 || e.target.closest(".sheet__head, input, textarea, select") || scrolled(e.target, sheet)) return;
  pull = { sheet, x: e.touches[0].clientX, y: e.touches[0].clientY, by: 0 };
}, { passive: true });

document.addEventListener("touchmove", (e) => {
  if (!pull) return;
  const by = e.touches[0].clientY - pull.y;
  // Vers le haut ou de côté : c'est un défilement.
  if (!pull.by && (by <= 0 || Math.abs(e.touches[0].clientX - pull.x) > by || !e.cancelable)) return (pull = null);
  e.preventDefault();
  pull.by = Math.max(1, by);
  follow(pull.sheet, pull.by);
}, { passive: false });

function letGo(e) {
  if (!pull) return;
  const { sheet, by } = pull;
  pull = null;
  settle(sheet, by > ENOUGH && e.type === "touchend");
}
document.addEventListener("touchend", letGo);
document.addEventListener("touchcancel", letGo);

const outside = (e) => {
  if (!e.target.matches?.("dialog.sheet") || onHandle(e)) return false;
  const box = e.target.getBoundingClientRect();
  return e.clientY < box.top || e.clientX < box.left || e.clientX > box.right;
};
// Il faut avoir appuyé et relâché à côté : un geste commencé dans la fenêtre ne la ferme pas.
let pressedOutside = false;
document.addEventListener("pointerdown", (e) => (pressedOutside = outside(e)));
document.addEventListener("click", (e) => pressedOutside && outside(e) && dismiss(e.target));
