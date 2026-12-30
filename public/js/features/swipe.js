// Les fenêtres du bas se ferment en tirant leur poignée ou leur titre vers le bas, comme sur un téléphone.
const ENOUGH = 90;
let drag = null;

document.addEventListener("pointerdown", (e) => {
  const head = e.target.closest("dialog.sheet .sheet__head");
  if (!head || e.target.closest("button")) return;
  head.setPointerCapture(e.pointerId);
  drag = { sheet: head.closest("dialog"), from: e.clientY, by: 0 };
  drag.sheet.style.transition = "none";
});

document.addEventListener("pointermove", (e) => {
  if (!drag) return;
  drag.by = Math.max(0, e.clientY - drag.from);
  drag.sheet.style.translate = `0 ${drag.by}px`;
});

function release(e) {
  if (!drag) return;
  const { sheet, by } = drag;
  drag = null;
  // Lâchée trop tôt, elle remonte.
  sheet.style.transition = "translate 0.18s ease-out";
  if (by > ENOUGH && e.type === "pointerup") sheet.close();
  sheet.style.translate = "";
}
document.addEventListener("pointerup", release);
document.addEventListener("pointercancel", release);
