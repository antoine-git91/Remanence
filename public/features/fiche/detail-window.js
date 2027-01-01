// Le HTML de la fiche, avec ses écrans impressions, coach et « À savoir ». Le comportement est dans detail.js, le style dans detail-window.css.
document.body.insertAdjacentHTML(
  "beforeend",
  `<dialog id="modal-detail" class="modal sheet detail">
  <div class="sheet__head detail__head">
    <form method="dialog"><button value="cancel" aria-label="Fermer"><svg class="ico" aria-hidden="true"><use href="#i-close"></use></svg></button></form>
    <div class="detail__sub">
      <button id="btn-detail-back" class="btn btn--ghost" type="button" aria-label="Retour à la fiche"><svg class="ico" aria-hidden="true"><use href="#i-back"></use></svg></button>
      <img id="detail-sub-cover" alt="" />
      <div><p id="detail-sub-title"></p><h2 id="detail-sub-name" class="muted"></h2></div>
    </div>
  </div>

  <div class="modal__body stack">
    <button id="btn-series-back" class="btn page-back hidden" type="button"><svg class="ico ico--lead" aria-hidden="true"><use href="#i-back"></use></svg> Retour à la série</button>

    <section class="tech-sheet" data-panel="fiche">
      <button id="btn-edit-work" class="btn detail__edit" type="button" aria-label="Modifier" title="Modifier"><svg class="ico" aria-hidden="true"><use href="#i-pencil"></use></svg></button>
      <div class="detail__top">
        <button id="btn-zoom" class="detail-cover-btn" type="button" aria-label="Agrandir l'image"><img id="detail-cover" class="detail-cover hidden" alt="" /><svg class="ico" aria-hidden="true"><use href="#i-zoom"></use></svg></button>
        <div class="detail__titles"><h2 id="detail-title"></h2><p id="detail-creators" class="creators"></p></div>
      </div>
      <div id="detail-sheet" class="tech-sheet__grid"></div>
      <form id="form-quick-progress" class="tech-sheet__progress">
        <select id="quick-status" class="hidden">
          <option value="en_cours">En cours</option>
          <option value="a_voir">À découvrir</option>
          <option value="termine">Terminé</option>
        </select>
        <select id="quick-rating" class="hidden">
          <option value="0">Pas encore noté</option>
          <option value="1">★</option>
          <option value="2">★★</option>
          <option value="3">★★★</option>
          <option value="4">★★★★</option>
          <option value="5">★★★★★</option>
        </select>
        <div class="segmented" role="group" aria-label="Statut"><button type="button" class="btn" data-quick-status="a_voir" aria-pressed="false">À découvrir</button><button type="button" class="btn" data-quick-status="en_cours" aria-pressed="false">En cours</button><button type="button" class="btn" data-quick-status="termine" aria-pressed="false">Terminé</button></div>
        <div class="quick__line">
          <label id="quick-page" class="quick__page">Page <input id="quick-progress" type="number" min="0" inputmode="numeric" aria-label="Progression actuelle" /> <span class="muted">sur <span id="quick-total">0</span></span></label>
          <div id="quick-stars" class="starpick" role="group" aria-label="Ta note"><button type="button" data-quick-star="1" aria-label="1 sur 5"><svg class="ico" aria-hidden="true"><use href="#i-star"></use></svg></button><button type="button" data-quick-star="2" aria-label="2 sur 5"><svg class="ico" aria-hidden="true"><use href="#i-star"></use></svg></button><button type="button" data-quick-star="3" aria-label="3 sur 5"><svg class="ico" aria-hidden="true"><use href="#i-star"></use></svg></button><button type="button" data-quick-star="4" aria-label="4 sur 5"><svg class="ico" aria-hidden="true"><use href="#i-star"></use></svg></button><button type="button" data-quick-star="5" aria-label="5 sur 5"><svg class="ico" aria-hidden="true"><use href="#i-star"></use></svg></button></div>
          <button id="quick-submit" class="btn btn--primary" type="submit">Mettre à jour</button>
        </div>
      </form>
    </section>

    <section class="panel" data-panel="reflexions">
        <form id="form-reflection" class="stack">
          <button id="btn-quote" class="btn" type="button" data-only="livre"><svg class="ico ico--lead" aria-hidden="true"><use href="#i-camera"></use></svg> Photographier une citation</button>
          <input id="quote-input" type="file" accept="image/*" capture="environment" hidden />
          <textarea id="reflection-content" rows="3" required placeholder="Note une idée, une citation, un lien conceptuel..."></textarea>
          <label class="check"><input id="reflection-private" type="checkbox" /> Garder pour moi (jamais envoyée à l'IA)</label>
          <button class="btn btn--primary" type="submit">Ajouter l'impression</button>
        </form>
        <small class="muted privacy"><svg class="ico ico--lead" aria-hidden="true"><use href="#i-lock"></use></svg> Tes impressions sans cadenas peuvent être envoyées à l'IA de Google : n'y mets jamais de données personnelles (nom, adresse, santé…).</small>
        <ul id="reflections-list" class="notes-list"></ul>
      </section>

    <section class="panel hidden" data-panel="savoir">
      <div id="about" class="about stack"></div>
    </section>

    <section class="panel" data-panel="coach">
        <details class="privacy privacy--coach">
          <summary><svg class="ico ico--lead" aria-hidden="true"><use href="#i-lock"></use></svg> <strong>N'écris rien de personnel.</strong> <span class="privacy__more">Détail</span></summary>
          <p>Ni nom, adresse, téléphone ou e-mail, ni santé, argent ou mot de passe, ni rien sur tes proches. Tes messages et tes impressions sans cadenas sont envoyés à l'IA de Google.</p>
        </details>
        <div id="coach-messages" class="chat"></div>
        <button id="coach-ideas" type="button" class="coach-ideas hidden" aria-haspopup="dialog"><svg class="ico ico--lead" aria-hidden="true"><use href="#i-sparkle"></use></svg> <span>Propositions du coach (<span id="coach-ideas-count">0</span>)</span><svg class="ico coach-ideas__up" aria-hidden="true"><use href="#i-up"></use></svg></button>
        <div class="chips chips--scroll">
          <button id="btn-synthesize" type="button" class="btn hidden">Synthétiser</button>
          <button type="button" class="btn" data-while="a_voir" data-goal="envie" data-ask="Donne-moi envie de commencer, sans rien me révéler.">Donne-moi envie</button>
          <button type="button" class="btn" data-while="a_voir" data-goal="pourmoi" data-ask="Est-ce que c’est pour moi ? Compare avec ce que j’ai noté, sans rien me révéler.">C’est pour moi ?</button>
          <button type="button" class="btn" data-while="en_cours" data-goal="rappel" data-ask="Rappelle-moi où j'en étais, seulement à partir de mes notes et de nos échanges.">Où j'en étais ?</button>
          <button type="button" class="btn" data-while="en_cours termine" data-goal="bloque" data-ask="Je bloque. Aide-moi à comprendre pourquoi et à reprendre.">Je bloque</button>
          <button type="button" class="btn" data-while="en_cours" data-goal="envie" data-ask="Donne-moi envie de reprendre, sans rien me révéler.">Donne-moi envie</button>
          <button type="button" class="btn" data-while="en_cours termine" data-goal="debat" data-ask="Débattons de mes impressions : choisis-en une et propose-moi un autre point de vue.">Débattre de mes impressions</button>
          <button type="button" class="btn" data-goal="decouvrir" data-ask="À partir de notre discussion, propose-moi quoi découvrir ensuite.">Et après ?</button>
          <button type="button" class="btn" data-goal="eclaircir" data-ask="Aide-moi à éclaircir une idée de l'œuvre à partir de mes notes. Commence par me demander laquelle si ce n'est pas clair.">Éclaircir une idée</button>
          <button type="button" class="btn" data-goal="liens" data-ask="Est-ce que ça rejoint quelque chose que j'ai écrit sur une autre œuvre ?">Relier à mes autres œuvres</button>
          <button id="btn-clear-coach" class="btn btn--ghost" type="button">Réinitialiser</button>
        </div>
        <form id="form-coach" class="composer">
          <textarea id="coach-input" rows="1" required placeholder="Écris ici…" aria-label="Ton message au coach"></textarea>
          <button class="btn btn--primary" type="submit" aria-label="Envoyer">↑</button>
        </form>
      </section>
  </div>
  <div class="detail__actions">
    <button id="btn-open-notes" class="btn" type="button"><svg class="ico ico--lead" aria-hidden="true"><use href="#i-chat"></use></svg> Mes impressions</button>
    <button id="btn-open-coach" class="btn btn--ai coach-btn" type="button"><span><svg class="ico ico--lead" aria-hidden="true"><use href="#i-sparkle"></use></svg> Coach</span><small id="coach-why"></small></button>
  </div>
</dialog>`
);
