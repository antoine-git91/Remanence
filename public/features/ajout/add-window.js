// Le HTML de la fenêtre d'ajout et de modification, et de son « À savoir ». Le comportement est dans form.js, le style dans add-window.css.
document.body.insertAdjacentHTML(
  "beforeend",
  `<dialog id="modal-add" class="modal sheet">
  <form method="dialog" class="sheet__head add-head">
    <button id="btn-add-back" class="btn btn--ghost sheet__back hidden" type="button" aria-label="Retour à la recherche"><svg class="ico" aria-hidden="true"><use href="#i-back"></use></svg></button>
    <h2 id="modal-add-title">Ajouter une œuvre</h2>
    <button class="btn btn--ghost" value="cancel" aria-label="Fermer"><svg class="ico" aria-hidden="true"><use href="#i-close"></use></svg></button>
  </form>
  <div class="sheet__head edit-head"><h2 id="edit-head">Modifier</h2></div>

  <div class="modal__body">
    <div class="field hidden">
      <label for="add-universe">Univers</label>
      <select id="add-universe">
        <option value="film">Film</option>
        <option value="livre">Livre</option>
      </select>
    </div>

    <button id="btn-open-search" class="btn searchbox-open" type="button" aria-haspopup="dialog"><svg class="ico ico--lead" aria-hidden="true"><use href="#i-search"></use></svg> Rechercher un film</button>

    <form id="form-add-work" class="stack">
      <input type="hidden" id="work-id" />
      <input type="hidden" id="work-tmdb-id" />
      <input type="hidden" id="work-tmdb-url" />
      <input type="hidden" id="work-poster-url" />

      <div id="add-preview" class="add-preview hidden">
        <img id="add-preview-img" alt="" />
        <button id="add-preview-nocover" class="btn add-preview__nocover" type="button" aria-label="Ajouter une image"><svg class="ico" aria-hidden="true"><use href="#i-image"></use></svg></button>
        <div><strong id="add-preview-title"></strong><span id="add-preview-by" class="muted"></span><span id="add-preview-meta" class="muted"></span></div>
      </div>
      <div class="field">
        <span id="status-label" class="field__label">Où en es-tu ?</span>
        <div class="segmented" role="group" aria-labelledby="status-label"><button type="button" class="btn" data-status-pick="a_voir" aria-pressed="false">À découvrir</button><button type="button" class="btn" data-status-pick="en_cours" aria-pressed="false">En cours</button><button type="button" class="btn" data-status-pick="termine" aria-pressed="false">Terminé</button></div>
        <select id="work-status" class="hidden">
          <option value="en_cours">En cours</option>
          <option value="a_voir">À découvrir</option>
          <option value="termine">Terminé</option>
        </select>
      </div>

      <label class="owned-check"><input type="checkbox" id="work-owned" /> Je l'ai chez moi</label>

      <div id="add-trailer"></div>
      <div id="add-summary" class="tech-sheet__synopsis hidden">
        <strong></strong>
        <p class="clamped"></p>
        <button type="button" class="linkish more-text hidden" aria-expanded="false">Voir plus</button>
      </div>
      <button id="btn-add-about" type="button" class="btn btn--ai about-card hidden"><svg class="ico" aria-hidden="true"><use href="#i-sparkle"></use></svg><span>Ce qu’il faut savoir<small>Histoire, ton, contexte</small></span><span class="muted" aria-hidden="true">›</span></button>
      <p id="cover-note" class="muted hidden" role="status"></p>
      <div id="work-identity">
      <div class="edit-cover">
        <img id="edit-cover-img" class="hidden" alt="" />
        <button id="edit-search" type="button" class="linkish">Chercher</button>
      </div>
      <div class="edit-fields">
      <div class="field">
        <label for="work-title">Titre</label>
        <input id="work-title" type="text" required />
      </div>

      <div class="row">
        <div class="field" data-only="film">
          <label for="creator-director">Réalisateur</label>
          <input id="creator-director" type="text" />
        </div>
        <div class="field" data-only="livre">
          <label for="creator-author">Auteur</label>
          <input id="creator-author" type="text" />
        </div>
      </div>

      </div>
      </div>
      <div class="field reading">
        <label for="finished-year">Terminé en</label>
        <div class="row finished-when">
          <select id="finished-month" aria-label="Mois de fin (facultatif)"></select>
          <select id="finished-year" aria-label="Année de fin"></select>
        </div>
        <input id="work-finished" type="hidden" />
      </div>

      <div class="field reading">
        <span id="rating-label" class="field__label">Ta note</span>
        <div class="starpick" role="group" aria-labelledby="rating-label"><button type="button" data-star="1" aria-label="1 sur 5"><svg class="ico" aria-hidden="true"><use href="#i-star"></use></svg></button><button type="button" data-star="2" aria-label="2 sur 5"><svg class="ico" aria-hidden="true"><use href="#i-star"></use></svg></button><button type="button" data-star="3" aria-label="3 sur 5"><svg class="ico" aria-hidden="true"><use href="#i-star"></use></svg></button><button type="button" data-star="4" aria-label="4 sur 5"><svg class="ico" aria-hidden="true"><use href="#i-star"></use></svg></button><button type="button" data-star="5" aria-label="5 sur 5"><svg class="ico" aria-hidden="true"><use href="#i-star"></use></svg></button></div>
        <select id="work-rating" class="hidden">
          <option value="0">Pas encore noté</option>
          <option value="1">★</option>
          <option value="2">★★</option>
          <option value="3">★★★</option>
          <option value="4">★★★★</option>
          <option value="5">★★★★★</option>
        </select>
      </div>

      <div class="field reading">
        <label for="work-reflection">Ton impression (facultatif)</label>
        <textarea id="work-reflection" rows="3" placeholder="Ce qui te reste : une idée, une scène, une gêne…"></textarea>
      </div>

        <div class="field" id="progress-field">
          <label for="work-progress">Progression</label>
          <input id="work-progress" type="number" min="0" value="0" />
        </div>
      <details id="work-more" class="more">
        <summary><svg class="ico" aria-hidden="true"><use href="#i-plus"></use></svg> Plus de détails <span class="muted">série, édition, image…</span></summary>
      <div class="row">
        <div class="field">
          <label for="work-year">Année</label>
          <input id="work-year" type="number" min="1800" max="2100" placeholder="Ex : 1982" />
        </div>
        <div class="field">
          <label for="work-format">Format</label>
          <input id="work-format" type="text" placeholder="Ex : Poche, Grand format, 4K" />
        </div>
      </div>

      <div class="field">
        <label for="work-series">Série</label>
        <input id="work-series" type="text" list="series-names" placeholder="Laisser vide si l'œuvre est seule" />
        <datalist id="series-names"></datalist>
      </div>
      <div class="row">
        <div class="field">
          <label for="work-series-number">Tome n°</label>
          <input id="work-series-number" type="number" min="1" max="999" />
        </div>
        <div class="field">
          <label for="work-series-total">Nombre de tomes</label>
          <input id="work-series-total" type="number" min="1" max="999" />
        </div>
      </div>

      <div class="row">
        <div class="field" data-only="livre">
          <label for="work-publisher">Édition</label>
          <input id="work-publisher" type="text" placeholder="Ex : Pocket, Robert Laffont" />
        </div>
        <div class="field" data-only="livre">
          <label for="work-isbn">ISBN / code-barres</label>
          <input id="work-isbn" type="text" inputmode="numeric" placeholder="978..." />
        </div>
      </div>

      <div class="field">
        <label for="work-cover">Couverture (ta propre photo)</label>
        <img id="cover-preview" class="cover-preview hidden" alt="Aperçu de la couverture" />
        <input id="work-cover" type="file" accept="image/*" />
        <button id="btn-paste-cover" class="btn hidden" type="button"><svg class="ico ico--lead" aria-hidden="true"><use href="#i-clipboard"></use></svg> Coller la couverture</button>
        <button id="btn-use-cover" class="btn hidden" type="button">Utiliser la couverture trouvée</button>
        <input id="work-cover-url" type="url" placeholder="Ou colle l'adresse d'une image (https://…)" aria-label="Adresse d'une image" />
        <a id="cover-web-search" class="muted" target="_blank" rel="noopener noreferrer">Chercher une image sur le web <svg class="ico" aria-hidden="true"><use href="#i-external"></use></svg></a>
        <small class="muted">Puis appui long sur l'image, « Copier l'image », et « Coller ».</small>
      </div>

      <div class="row">
        <div class="field">
          <label for="work-genre">Genre</label>
          <input id="work-genre" type="text" placeholder="Rempli par la recherche, modifiable" />
        </div>
      </div>

      <label class="check" data-only="livre">
        <input id="work-comic" type="checkbox" />
        C'est une BD, un manga ou des comics
      </label>

      <div class="row" id="comic-creators">
        <div class="field" data-only="livre">
          <label for="creator-illustrator">Illustrateur</label>
          <input id="creator-illustrator" type="text" />
        </div>
        <div class="field" data-only="livre">
          <label for="creator-colorist">Coloriste</label>
          <input id="creator-colorist" type="text" />
        </div>
      </div>

      <div class="field">
        <label for="work-synopsis">Synopsis / Cadrage</label>
        <textarea id="work-synopsis" rows="3" placeholder="Résumé court ou contexte de lecture/visionnage..."></textarea>
      </div>

        <div class="field">
          <label for="work-total">Nombre de pages</label>
          <input id="work-total" type="number" min="0" value="0" />
        </div>
      </details>
      <button id="btn-delete-work" class="btn btn--danger hidden" type="button">Supprimer</button>
      <div class="row form-actions form-actions--sticky">
        <button id="btn-cancel-edit" class="btn" type="button">Annuler</button>
        <button id="btn-add-skip" class="btn hidden" type="button">Passer</button>
        <button id="btn-add-coach" class="btn btn--ai coach-btn hidden" type="button"><span><svg class="ico" aria-hidden="true"><use href="#i-sparkle"></use></svg> Coach</span><small>Est-il pour toi ?</small></button>
        <button class="btn btn--primary" type="submit">Valider</button>
      </div>
    </form>
  </div>
</dialog>

<dialog id="modal-about" class="modal sheet" aria-labelledby="draft-about-title">
  <div class="sheet__head"><div><h2 id="draft-about-title">À savoir</h2><p id="draft-about-work" class="muted"></p></div></div>
  <div class="modal__body"><div id="draft-about" class="about stack"></div></div>
</dialog>`
);
