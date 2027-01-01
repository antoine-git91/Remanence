// La discussion avec l'IA, la même pour la fenêtre IA et le coach : accueil, bulles, attente, actions et saisie.
// Elle ne connaît ni les œuvres ni l'API : on lui donne du texte et des boutons.
const LOGO = '<svg class="ai-logo" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-sparkle"></use></svg>';

// L'accueil d'un fil vide.
export function hello(question, note) {
  const box = document.createElement("div");
  box.className = "ai__hello";
  box.innerHTML = `${LOGO}<p></p>`;
  box.querySelector("p").textContent = question;
  if (note) box.append(Object.assign(document.createElement("p"), { className: "ai__note", textContent: note }));
  return box;
}

// Le nom au-dessus d'une réponse.
export function signature(name) {
  const line = document.createElement("div");
  line.className = "ai__from";
  line.innerHTML = LOGO;
  line.append(name);
  return line;
}

export function bubble(mine, text) {
  return Object.assign(document.createElement("div"), { className: `msg msg--${mine ? "user" : "model"}`, textContent: text });
}

// Trois points tant que la réponse se prépare.
export function typing(label) {
  const box = bubble(false, label);
  box.classList.add("msg--typing");
  box.setAttribute("role", "status");
  box.insertAdjacentHTML("beforeend", "<i></i><i></i><i></i>");
  return box;
}

// Les boutons sous un message, du côté de celui qui l'a écrit.
export function actionsRow(buttons, mine = false) {
  const row = document.createElement("div");
  row.className = `msg__actions${mine ? " msg__actions--user" : ""}`;
  row.append(...buttons);
  return row;
}

// La question en haut du fil : la réponse se lit dessous, depuis son début.
export function showFrom(thread, message) {
  if (message) thread.scrollTop += message.getBoundingClientRect().top - thread.getBoundingClientRect().top - 8;
}

// La saisie : elle grandit avec le texte (la feuille de style borne sa hauteur) ; au clavier d'ordinateur Entrée envoie,
// au doigt elle va à la ligne. `send` reçoit le message ; `ready` dit s'il peut partir maintenant.
export function composer(form, send, ready = () => true) {
  const input = form.querySelector("textarea");
  const fit = () => {
    input.style.height = "auto";
    if (input.value) input.style.height = `${input.scrollHeight + 2}px`;
  };
  const set = (text) => {
    input.value = text;
    fit();
  };
  input.addEventListener("input", fit);
  input.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || e.shiftKey || e.isComposing || !matchMedia("(pointer: fine)").matches) return;
    e.preventDefault();
    form.requestSubmit();
  });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text || !ready()) return;
    set("");
    send(text);
  });
  return {
    set,
    // Un message non traité revient dans la zone de saisie, si rien d'autre n'y a été écrit.
    restore(text) {
      if (!input.value) set(text);
    },
  };
}
