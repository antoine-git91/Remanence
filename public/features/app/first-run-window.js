// Les fenêtres de la première connexion : bienvenue, visite proposée, visite.
// Leur comportement est dans first-run.js et tour.js, leur style dans first-run-window.css.
const point = (ico, title, text) =>
  `<li><svg class="ico" aria-hidden="true"><use href="#i-${ico}"></use></svg><span><strong>${title}</strong>${text ? `<span class="muted">${text}</span>` : ""}</span></li>`;

document.body.insertAdjacentHTML(
  "beforeend",
  `<dialog id="modal-welcome" class="modal sheet first" aria-labelledby="welcome-title">
  <div class="first__body">
    <h2 id="welcome-title" class="first__title">Bienvenue dans Rémanence</h2>
    <p>Ton carnet de films et de livres, avec une IA pour en parler.</p>
    <div class="first__box">
      <h3>Avant de commencer, à savoir sur l'IA</h3>
      <ul class="first__list">
        ${point("sparkle", "C'est Gemini, de Google", "Il reçoit tes œuvres, tes messages, tes photos et tes impressions.")}
        ${point("lock", "Le cadenas garde une impression pour toi", "Elle n'est alors jamais envoyée à l'IA.")}
        ${point("pencil", "N'écris rien de personnel", "Google peut garder ces textes.")}
        ${point("chat", "Elle peut se tromper", "Ni médecin, ni psychologue. En cas de mal-être : 3114. En cas d'urgence : 112.")}
      </ul>
    </div>
    <p class="muted">Le texte complet t'attend dans la cloche.</p>
  </div>
  <div class="first__actions"><button id="welcome-ok" class="btn btn--primary" type="button" autofocus>J'ai compris</button></div>
</dialog>
<dialog id="modal-offer" class="modal sheet first" aria-labelledby="offer-title">
  <form method="dialog" class="sheet__head">
    <h2 id="offer-title" class="first__title">Une petite visite ?</h2>
    <button value="cancel" aria-label="Fermer"></button>
  </form>
  <div class="first__body">
    <p>Quatre écrans, moins d'une minute. Tu vas voir comment :</p>
    <ul class="first__list">
      ${point("plus", "ajouter un film ou un livre")}
      ${point("book", "suivre où tu en es")}
      ${point("chat", "en parler avec le coach")}
      ${point("sparkle", "trouver la suite")}
    </ul>
    <p class="muted">Tu la retrouveras dans l'aide, en haut du profil.</p>
  </div>
  <div class="first__actions">
    <button id="offer-later" class="btn" type="button">Plus tard</button>
    <button id="offer-see" class="btn btn--primary" type="button" autofocus>Voir la visite</button>
  </div>
</dialog>
<dialog id="modal-tour" class="modal sheet first tour" aria-labelledby="tour-title">
  <form method="dialog" class="sheet__head">
    <div><p id="tour-count" class="muted"></p><h2 id="tour-title" class="first__title"></h2></div>
    <button value="cancel" aria-label="Fermer"></button>
  </form>
  <p id="tour-text" class="tour__text"></p>
  <div class="tour__stage"><div class="tour__phone"><img id="tour-img" alt="" /></div></div>
  <div class="first__actions">
    <button id="tour-skip" class="btn" type="button">Quitter</button>
    <button id="tour-prev" class="btn" type="button">Précédent</button>
    <button id="tour-next" class="btn btn--primary" type="button" autofocus>Suivant</button>
  </div>
</dialog>`
);
