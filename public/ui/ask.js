// La seule façon de poser une question avant d'agir : une petite fenêtre du bas, fermée par « Annuler ».
// Elle répond la valeur du bouton touché, ou "" si on renonce (Annuler, fenêtre baissée, à côté, retour).
const make = (tag, props) => Object.assign(document.createElement(tag), props);

export function ask({ id = "modal-confirm", title, text = "", choices, cancel = "Annuler", stay = false }) {
  document.getElementById(id)?.remove();
  const dialog = make("dialog", { id, className: "modal sheet ask" });
  dialog.setAttribute("aria-labelledby", `${id}-title`);
  const head = make("div", { className: "sheet__head" });
  head.append(make("h2", { id: `${id}-title`, textContent: title }));
  const body = make("form", { method: "dialog", className: "modal__body stack" });
  if (text) body.append(make("p", { className: "muted", textContent: text }));
  for (const [index, { value, label, danger }] of choices.entries()) {
    const look = danger ? "btn btn--danger" : index ? "btn" : "btn btn--primary";
    body.append(make("button", { className: look, value, textContent: label }));
  }
  // Devant une action définitive, la touche Entrée tombe sur « Annuler ».
  const back = make("button", { className: "btn btn--ghost", value: "", textContent: cancel, autofocus: choices.some((c) => c.danger) });
  // `stay` : rester est la réponse mise en avant, en premier.
  if (stay) {
    for (const node of body.querySelectorAll("button")) node.className = "btn";
    back.className = "btn btn--primary";
    body.querySelector("button").before(back);
  } else body.append(back);
  dialog.append(head, body);
  document.body.append(dialog);
  dialog.returnValue = "";
  dialog.showModal();
  return new Promise((resolve) =>
    dialog.addEventListener(
      "close",
      () => {
        dialog.remove();
        resolve(dialog.returnValue);
      },
      { once: true }
    )
  );
}

// Oui ou non. `label` nomme l'action (« Supprimer »), jamais « OK ».
export const confirmAction = async (title, label, { text, danger, cancel, id } = {}) =>
  (await ask({ id, title, text, cancel, choices: [{ value: "yes", label, danger }] })) === "yes";
