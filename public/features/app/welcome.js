// Juste après la connexion : la caméra, le livre puis le crayon, en entier, pendant que tout arrive.
import { MOVE, STEP, between, figure } from "../../js/figures.js";

const sequence = ["camera", "livre", "crayon"];
const svg = document.querySelector("#splash .splash__figures");

if (document.documentElement.dataset.splash === "welcome") {
  figure(svg, sequence[0]);
  let start;
  const play = (now) => {
    if (start === undefined) start = window.remanenceSplashStart = now;
    const i = Math.floor((now - start) / STEP);
    // Si le chargement dure, la ronde continue.
    between(svg, sequence[(i + sequence.length - 1) % sequence.length], sequence[i % sequence.length], i ? Math.min(1, (now - start - i * STEP) / MOVE) : 1);
    if (document.documentElement.dataset.splash === "welcome") requestAnimationFrame(play);
  };
  requestAnimationFrame(play);
}
