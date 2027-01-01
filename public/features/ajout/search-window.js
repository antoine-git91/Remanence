// Le HTML de la fenêtre de recherche. Le comportement est dans search.js, le style dans search-window.css.
document.body.insertAdjacentHTML(
  "beforeend",
  `<dialog id="modal-search" class="modal sheet">
  <form method="dialog" class="sheet__head">
    <h2 id="search-title">Rechercher</h2>
    <button class="btn btn--ghost" value="cancel" aria-label="Fermer"><svg class="ico" aria-hidden="true"><use href="#i-close"></use></svg></button>
  </form>
  <div class="modal__body stack">
    <form id="form-search" class="stack">
      <div class="field">
        <label id="search-q-label" class="sr-only" for="search-q">Titre</label>
        <div class="searchline">
          <input id="search-q" type="search" enterkeyhint="search" />
          <button id="btn-search" class="btn btn--primary" type="submit" aria-label="Chercher"><svg class="ico" aria-hidden="true"><use href="#i-search"></use></svg></button>
        </div>
        <label id="btn-scan" class="btn hidden" data-search="livre" for="scan-input"><svg class="ico ico--lead" aria-hidden="true"><use href="#i-camera"></use></svg> Scanner le code-barres</label>
        <input id="scan-input" type="file" accept="image/*" capture="environment" hidden />

      </div>
      <details id="search-more" class="more">
        <summary><svg class="ico" aria-hidden="true"><use href="#i-plus"></use></svg> Plus de critères</summary>
      <div class="field" data-search="film">
        <label for="search-director">Réalisateur</label>
        <input id="search-director" type="search" placeholder="Ex : Denis Villeneuve" />
      </div>
      <div class="field" data-search="film">
        <label for="search-actor">Acteur ou actrice</label>
        <input id="search-actor" type="search" placeholder="Ex : Zendaya" />
      </div>
      <div class="field" data-search="livre">
        <label for="search-author">Auteur</label>
        <input id="search-author" type="search" placeholder="Ex : Frank Herbert" />
      </div>
      <div class="field" data-search="livre">
        <label for="search-publisher">Édition (éditeur)</label>
        <input id="search-publisher" type="search" placeholder="Ex : Pocket, Folio" />
      </div>
      <div class="field">
        <label for="search-year">Année</label>
        <input id="search-year" type="number" min="1800" max="2100" />
      </div>
      <div class="field" data-search="livre">
        <label for="search-isbn">ISBN / code-barres</label>
        <input id="search-isbn" type="search" inputmode="numeric" placeholder="978..." />
      </div>
      </details>
    </form>
    <div id="add-choices" class="add-choices hidden">
      <button id="btn-add-photo" class="btn" type="button"><svg class="ico" aria-hidden="true"><use href="#i-camera"></use></svg> Photo ou image</button>
      <button id="btn-add-manual" class="btn" type="button"><svg class="ico" aria-hidden="true"><use href="#i-pencil"></use></svg> Saisir à la main</button>
    </div>
    <p id="add-hint" class="muted hidden">Une photo peut contenir plusieurs œuvres : elles sont ajoutées ensemble.</p>
    <p id="search-notice" class="muted" role="status"></p>
    <ul id="search-results" class="search-results" aria-live="polite"></ul>
    <p id="search-google" class="muted hidden">Powered by Google</p>
    <section id="rescue" class="rescue stack" data-search="livre" aria-label="Lire mon exemplaire">
      <p><strong>Introuvable ?</strong> <span class="muted">Photographie ton exemplaire.</span></p>
      <div class="row">
        <label class="btn" for="rescue-front"><svg class="ico ico--lead" aria-hidden="true"><use href="#i-camera"></use></svg> Couverture</label>
        <label class="btn" for="rescue-back"><svg class="ico ico--lead" aria-hidden="true"><use href="#i-camera"></use></svg> 4ᵉ de couverture</label>
      </div>
      <input id="rescue-front" type="file" accept="image/*" capture="environment" hidden />
      <input id="rescue-back" type="file" accept="image/*" capture="environment" hidden />
      <button id="btn-rescue" class="btn" type="button" disabled>Lire les photos</button>
      <p id="rescue-status" class="muted" role="status"></p>
      <small class="muted privacy"><svg class="ico ico--lead" aria-hidden="true"><use href="#i-lock"></use></svg> Les photos sont envoyées à l'IA de Google : n'y mets jamais de données personnelles (nom, adresse, santé…).</small>
    </section>
  </div>
</dialog>`
);
