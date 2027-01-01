// Ce qui signe une conversation avec l'IA : le signe en couleurs, l'accueil d'un fil vide et le nom au-dessus des réponses.
const LOGO = '<svg class="ai-logo" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-sparkle"></use></svg>';

export function hello(question, note) {
  const box = document.createElement("div");
  box.className = "ai__hello";
  box.innerHTML = `${LOGO}<p></p>`;
  box.querySelector("p").textContent = question;
  if (note) box.append(Object.assign(document.createElement("p"), { className: "ai__note", textContent: note }));
  return box;
}

export function signature(name) {
  const line = document.createElement("div");
  line.className = "ai__from";
  line.innerHTML = LOGO;
  line.append(name);
  return line;
}
