// La fenêtre du questionnaire et son bandeau. Le comportement est dans quiz.js, le style dans quiz-window.css.
document.body.insertAdjacentHTML(
  "beforeend",
  `<dialog id="modal-quiz" class="modal sheet first quiz" aria-labelledby="quiz-title">
  <form method="dialog" class="sheet__head">
    <button id="quiz-back" class="btn btn--ghost sheet__back hidden" type="button" aria-label="Question précédente"><svg class="ico" aria-hidden="true"><use href="#i-back"></use></svg></button>
    <div><p id="quiz-count" class="muted"></p><h2 id="quiz-title" tabindex="-1" autofocus class="first__title"></h2></div>
    <button value="cancel" aria-label="Fermer"></button>
  </form>
  <div id="quiz-body" class="first__body"></div>
  <div id="quiz-actions" class="first__actions"></div>
</dialog>`
);

document.querySelector(".header").insertAdjacentHTML(
  "beforebegin",
  `<section id="start-banner" class="start hidden" aria-labelledby="start-title">
  <div><h2 id="start-title">Pour commencer</h2><p class="muted">Des propositions qui peuvent te plaire.</p></div>
  <button id="start-close" class="btn btn--ghost" type="button" aria-label="Fermer"><svg class="ico" aria-hidden="true"><use href="#i-close"></use></svg></button>
  <button id="start-go" class="btn start__go" type="button">C'est parti</button>
</section>`
);
