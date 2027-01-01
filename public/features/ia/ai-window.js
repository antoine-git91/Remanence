// Le HTML de la fenêtre IA. Son comportement est dans ai.js, son style dans ai-window.css.
// Il est posé dès le chargement de ce module : ai.js l'importe avant de chercher ses éléments.
document.body.insertAdjacentHTML(
  "beforeend",
  `<dialog id="modal-chat-ai" class="modal modal--chat sheet" aria-labelledby="chat-ai-title">
  <form method="dialog" class="sheet__head">
    <svg class="ai-logo" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-sparkle"></use></svg>
    <h2 id="chat-ai-title">Demander à l'IA</h2>
    <button value="cancel" aria-label="Fermer"></button>
  </form>
  <div class="ai__body">
    <details class="privacy privacy--coach">
      <summary><svg class="ico ico--lead" aria-hidden="true"><use href="#i-lock"></use></svg> <strong>N'écris rien de personnel.</strong> <span class="privacy__more">Détail</span></summary>
      <p>Ta demande, tes photos, tes œuvres et tes impressions sans cadenas sont envoyées à l'IA de Google. Cette conversation n'est pas enregistrée.</p>
    </details>
    <div id="ai-thread" class="chat" aria-live="polite"></div>
    <button id="ai-ideas" type="button" class="coach-ideas hidden" aria-haspopup="dialog"><svg class="ico ico--lead" aria-hidden="true"><use href="#i-sparkle"></use></svg> <span>Propositions (<span id="ai-ideas-count">0</span>)</span><svg class="ico coach-ideas__up" aria-hidden="true"><use href="#i-up"></use></svg></button>
    <div class="chips chips--scroll">
      <button type="button" class="btn" data-example="Des romans comme ceux de ">Comme un auteur que j'aime…</button>
      <button type="button" class="btn" data-example="Un film ou un livre où ">Une histoire où…</button>
      <button type="button" class="btn" data-example="Est-ce que j'ajoute à ma liste ">J'ajoute ce titre ?</button>
      <button type="button" class="btn hidden" data-refine="Quelque chose de plus léger.">Plus léger</button>
      <button type="button" class="btn hidden" data-refine="Plutôt des films.">Des films plutôt</button>
      <button type="button" class="btn hidden" data-refine="Plutôt des livres.">Des livres plutôt</button>
      <button type="button" class="btn hidden" data-refine="Propose-en d'autres.">D'autres idées</button>
      <button type="button" class="btn hidden" data-about="Qu’est-ce qui pourrait me freiner ?">Qu’est-ce qui pourrait me freiner ?</button>
      <button type="button" class="btn hidden" data-about="Dans le même genre, qu’est-ce que tu me conseilles ?">Dans le même genre</button>
      <button id="btn-ai-clear" type="button" class="btn btn--ghost hidden">Réinitialiser</button>
    </div>
    <form id="form-ai" class="composer">
      <button id="btn-ai-photo" type="button" class="btn" aria-label="Photographier une couverture"><svg class="ico" aria-hidden="true"><use href="#i-camera"></use></svg></button>
      <textarea id="ai-input" rows="1" required placeholder="Écris ici…" aria-label="Ta demande à l'IA"></textarea>
      <button type="submit" class="btn btn--primary" aria-label="Envoyer">↑</button>
    </form>
  </div>
</dialog>`
);
