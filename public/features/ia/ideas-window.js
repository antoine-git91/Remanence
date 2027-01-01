// Le HTML de la fenêtre des propositions (coach et bouton IA). Le comportement est dans coach-ideas.js.
document.body.insertAdjacentHTML(
  "beforeend",
  `<dialog id="modal-ideas" class="modal sheet" aria-label="Propositions du coach">
  <form method="dialog" class="sheet__head">
    <h2 id="ideas-title">Propositions du coach</h2>
    <button class="btn btn--icon" value="cancel" aria-label="Fermer">×</button>
  </form>
  <ul id="ideas-list" class="pcards"></ul>
</dialog>`
);
