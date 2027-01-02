// Les fenêtres de la première connexion : bienvenue, visite proposée, visite.
// Leur comportement est dans first-run.js et tour.js, leur style dans first-run-window.css.
const point = (ico, title, text) =>
  `<li><svg class="ico" aria-hidden="true"><use href="#i-${ico}"></use></svg><span><strong>${title}</strong>${text ? `<span class="muted">${text}</span>` : ""}</span></li>`;

document.body.insertAdjacentHTML(
  "beforeend",
  `<dialog id="modal-welcome" class="modal sheet first" aria-labelledby="welcome-title">
  <div class="first__body">
    <svg id="welcome-logo" class="first__logo" viewBox="0 0 100 100" aria-hidden="true"></svg>
    <h2 id="welcome-title" tabindex="-1" autofocus class="first__title">Bienvenue dans Rémanence</h2>
    <p>Ton carnet de films et de livres.</p>
    <h3 class="first__lead">Dans l'appli, tu découvriras une IA pour :</h3>
    <ul class="first__uses">
      <li>parler de ce que tu vois et lis, sans te raconter la suite ;</li>
      <li>trouver quoi découvrir, d'après les œuvres de ton carnet et en analysant tes impressions, c'est-à-dire ce que tu écris dessus ;</li>
      <li>reconnaître une couverture ou une affiche en photo.</li>
    </ul>
    <div class="first__box">
      <h3>Avant de commencer, à savoir sur l'IA</h3>
      <ul class="first__list">
        ${point("sparkle", "C'est Gemini, de Google, et il peut se tromper", "Il reçoit tes œuvres, tes messages, tes photos et tes impressions.")}
        ${point("lock", "Tu peux garder une impression pour toi", "Avec le cadenas, l'IA ne la lira jamais.")}
        ${point("pencil", "N'écris rien de personnel", "Google peut garder ces textes.")}
        ${point("chat", "N'utilise jamais l'IA pour un avis médical ou psychologique", "Si tu vas mal, alors parle à un proche ou à un professionnel, ou appelle le 3114. En cas d'urgence, le 112.")}
      </ul>
    </div>
    <p class="muted">Le texte complet t'attend dans la cloche.</p>
  </div>
  <p class="first__help">Si tu vas mal : 3114. Urgence : 112.</p>
  <div class="first__actions"><button id="welcome-ok" class="btn btn--primary" type="button">J'ai compris</button></div>
</dialog>
<dialog id="modal-offer" class="modal sheet first" aria-labelledby="offer-title">
  <form method="dialog" class="sheet__head">
    <h2 id="offer-title" tabindex="-1" autofocus class="first__title">Une petite visite ?</h2>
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
    <button id="offer-see" class="btn btn--primary" type="button">Voir la visite</button>
  </div>
</dialog>
<dialog id="modal-tour" class="modal sheet first tour" aria-labelledby="tour-title">
  <form method="dialog" class="sheet__head">
    <div><p id="tour-count" class="muted"></p><h2 id="tour-title" tabindex="-1" autofocus class="first__title"></h2></div>
    <button value="cancel" aria-label="Fermer"></button>
  </form>
  <p id="tour-text" class="tour__text"></p>
  <div class="tour__stage"><div class="tour__phone"><img id="tour-img" alt="" /></div></div>
  <div class="first__actions">
    <button id="tour-skip" class="btn" type="button">Quitter</button>
    <button id="tour-prev" class="btn" type="button">Précédent</button>
    <button id="tour-next" class="btn btn--primary" type="button">Suivant</button>
  </div>
</dialog>`
);

// Le logo est celui de l'écran d'ouverture : le R n'est dessiné qu'une fois.
document.getElementById("welcome-logo").innerHTML = document.querySelector("#splash svg").innerHTML;
