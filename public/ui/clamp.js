// Un texte limité à quelques lignes, avec « Voir plus ». Renvoie de quoi remesurer quand le texte change.
export function clamp(text, button) {
  const measure = () => {
    if (text.classList.contains("clamped")) button.classList.toggle("hidden", text.scrollHeight <= text.clientHeight + 1);
  };
  const open = (yes) => {
    text.classList.toggle("clamped", !yes);
    button.textContent = yes ? "Voir moins" : "Voir plus";
    button.setAttribute("aria-expanded", String(yes));
  };
  // Mesuré quand le texte s'affiche ou change de taille (onglet ouvert, texte complété).
  new ResizeObserver(measure).observe(text);
  button.addEventListener("click", () => open(text.classList.contains("clamped")));
  return () => {
    open(false);
    measure();
  };
}
