// Le HTML de la fenêtre des éditions à l'import. Le comportement est dans photo.js, le style dans editions-window.css.
document.body.insertAdjacentHTML(
  "beforeend",
  `<dialog id="modal-editions" class="modal sheet" aria-labelledby="editions-title">
  <form method="dialog" class="sheet__head">
    <h2 id="editions-title"></h2>
    <button class="btn btn--icon" value="cancel" aria-label="Fermer">×</button>
  </form>
  <div id="editions-body" class="sheet__scroll"></div>
  <button type="button" class="linkish sheet__none" data-pick="-1">Aucune de ces propositions</button>
</dialog>`
);
