// Le « + » sur les pages sans ajout : il est aspiré dans un point, qui reste à sa place, et en ressort au retour.
const fab = document.getElementById("btn-open-add");
const slot = fab.parentElement;
const art = slot.querySelector(".bar__away");
const DURATION = 450;
const RADIUS = 31;
// Le point, depuis le centre du bouton : au milieu de la barre.
const DOT = [0, 15];

const clamp = (v) => Math.max(0, Math.min(1, v));
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

let at = 0;
let goal = 0;
let frame = 0;
let color = ["", ""];

// p : 0 = bouton en place, 1 = parti. Les bords les plus proches du point partent les premiers.
function draw(p) {
  const q = clamp(p / 0.9);
  const move = (x, y) => {
    const far = clamp(Math.hypot(x - DOT[0], y - DOT[1]) / 52);
    const t = clamp((q - far * 0.42) / 0.58) ** 3;
    return [DOT[0] + (x - DOT[0]) * (1 - t) * (1 - 0.45 * Math.sin(Math.PI * t)), DOT[1] + (y - DOT[1]) * (1 - t)].map((v) => v.toFixed(1));
  };
  let shape = "";
  if (q <= 0.97) {
    const points = [...Array(72)].map((_, i) => move(RADIUS * Math.cos((i / 36) * Math.PI), RADIUS * Math.sin((i / 36) * Math.PI)));
    const [x, y] = move(0, 0);
    const k = 1 - clamp(q / 0.8) ** 3;
    shape =
      `<polygon points="${points.join(" ")}" fill="${color[0]}"/>` +
      `<path transform="translate(${x} ${y}) scale(${k})" opacity="${k}" d="M-11 0H11M0 -11V11" stroke="${color[1]}" stroke-width="3.2" stroke-linecap="round"/>`;
  }
  const dot = ease(clamp((p - 0.7) / 0.3));
  art.innerHTML = shape + (dot > 0 ? `<circle class="bar__dot" cx="${DOT[0]}" cy="${DOT[1]}" r="${4 * dot}"/>` : "");
}

function settle() {
  slot.classList.remove("bar__slot--moving");
  if (!goal) art.replaceChildren();
}

export function setAddAway(away) {
  const next = away ? 1 : 0;
  // Les couleurs se lisent quand le bouton est là : elles suivent la rubrique.
  if (!fab.classList.contains("hidden")) {
    const style = getComputedStyle(fab);
    color = [style.backgroundColor, style.color];
  }
  fab.classList.toggle("hidden", away);
  if (next === goal) return;
  goal = next;
  cancelAnimationFrame(frame);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    at = goal;
    draw(at);
    return settle();
  }
  slot.classList.add("bar__slot--moving");
  const from = at;
  const start = performance.now();
  const step = (now) => {
    at = from + (goal - from) * clamp((now - start) / (DURATION * Math.abs(goal - from) || 1));
    draw(at);
    if (at === goal) settle();
    else frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
}
