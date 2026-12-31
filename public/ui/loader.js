// Les attentes (coach, recherche, photo) : la caméra, le livre et le crayon se succèdent.
import { MOVE, STEP, between, figure, still } from "../js/figures.js";

const LOOP = ["camera", "livre", "crayon"];
const SPOTS = ".import__spinner, .msg--typing";
let running = false;

function fill() {
  for (const spot of document.querySelectorAll(SPOTS)) {
    if (spot.querySelector("svg.figures")) continue;
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "figures");
    svg.setAttribute("aria-hidden", "true");
    figure(svg, LOOP[0]);
    spot.prepend(svg);
  }
  if (!running && !still() && document.querySelector("svg.figures")) {
    running = true;
    requestAnimationFrame(tick);
  }
}

function tick(now) {
  const visible = [...document.querySelectorAll("svg.figures")].filter((svg) => svg.getClientRects().length);
  const i = Math.floor(now / STEP) % LOOP.length;
  for (const svg of visible) between(svg, LOOP[(i + LOOP.length - 1) % LOOP.length], LOOP[i], Math.min(1, (now % STEP) / MOVE));
  // Plus rien à l'écran : on s'arrête jusqu'au prochain changement.
  if (visible.length) requestAnimationFrame(tick);
  else running = false;
}

new MutationObserver(fill).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "open"] });
fill();
