// Figures faites des mêmes six triangles : on passe de l'une à l'autre en déplaçant leurs pointes.
const [O, O2, O3, B, B2, C] = ["film", "logo-orange-dark", "logo-orange-light", "livre", "logo-blue-dark", "logo-paper"].map((n) => `var(--${n})`);
const tri = (points, color) => [points.split(/[ ,]+/).map(Number), color];
const none = (x, y) => [[x, y, x, y, x, y], C];

export const FIGURES = {
  camera: [tri("14,40 64,40 14,78", O), tri("64,40 64,78 14,78", O2), tri("68,59 90,44 90,74", B), tri("16,36 28,16 40,36", O3), tri("42,36 52,20 62,36", B2), none(40, 60)],
  livre: [tri("48,30 12,22 12,70", O), tri("48,30 48,80 12,70", O2), tri("52,30 88,22 88,70", B), tri("52,30 52,80 88,70", B2), tri("12,74 48,84 16,80", C), tri("88,74 52,84 84,80", C)],
  crayon: [tri("66,14 86,34 26,54", O), tri("86,34 46,74 26,54", O2), tri("26,54 46,74 14,86", C), tri("70,10 80,4 96,20", B), tri("70,10 96,20 90,30", B2), tri("14,86 18,73 27,82", B)],
  r: [tri("26,22 40,22 26,79", O), tri("46,22 46,79 32,79", O2), tri("50,22 76,37 50,52", B), tri("52,56 76,79 58,79", O3), none(45, 50), none(55, 40)],
};

const SVG = "http://www.w3.org/2000/svg";
export const MOVE = 450;
export const STEP = 800;

export function figure(svg, name) {
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.replaceChildren(
    ...FIGURES[name].map(([points, color]) => {
      const polygon = document.createElementNS(SVG, "polygon");
      polygon.setAttribute("points", points.join(" "));
      polygon.style.fill = color;
      return polygon;
    })
  );
}

// Entre deux figures ; `k` va de 0 à 1.
export function between(svg, from, to, k) {
  const eased = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
  [...svg.children].forEach((polygon, i) => {
    const [a, colorA] = FIGURES[from][i];
    const [b, colorB] = FIGURES[to][i];
    polygon.setAttribute("points", a.map((v, j) => (v + (b[j] - v) * eased).toFixed(1)).join(" "));
    polygon.style.fill = eased < 0.5 ? colorA : colorB;
  });
}

export const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
