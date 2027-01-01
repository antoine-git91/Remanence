// Le HTML des fenêtres ouvertes depuis la fiche : auteur ou réalisateur, boutique, bande-annonce.
document.body.insertAdjacentHTML(
  "beforeend",
  `<dialog id="modal-creator" class="modal sheet">
  <form method="dialog" class="sheet__head">
    <h2 id="creator-title"></h2>
    <button class="btn btn--ghost" value="cancel" aria-label="Fermer"><svg class="ico" aria-hidden="true"><use href="#i-close"></use></svg></button>
  </form>
  <div class="modal__body stack">
    <p id="creator-status" class="muted" role="status"></p>
    <ul id="creator-list" class="creator-list"></ul>
  </div>
</dialog>

<dialog id="modal-shop" class="modal sheet">
  <form method="dialog" class="sheet__head">
    <h2 id="shop-title"></h2>
    <button class="btn btn--ghost" value="cancel" aria-label="Fermer"><svg class="ico" aria-hidden="true"><use href="#i-close"></use></svg></button>
  </form>
  <div id="shop-body" class="modal__body stack"></div>
</dialog>

<dialog id="modal-trailer" class="modal modal--wide" aria-labelledby="trailer-title">
  <form method="dialog" class="modal__header">
    <div><h2 id="trailer-title" class="modal__title"></h2><p id="trailer-version" class="muted"></p></div>
    <button class="btn btn--ghost" value="cancel" aria-label="Fermer"><svg class="ico" aria-hidden="true"><use href="#i-close"></use></svg></button>
  </form>
  <div class="modal__body trailer">
    <iframe id="trailer-frame" title="Bande-annonce" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>
    <a id="trailer-link" class="muted" target="_blank" rel="noopener noreferrer">La vidéo ne se lance pas ? Voir sur YouTube <svg class="ico" aria-hidden="true"><use href="#i-external"></use></svg></a>
  </div>
</dialog>`
);
