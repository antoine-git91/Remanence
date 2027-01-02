// La fenêtre du questionnaire et son bandeau. Le comportement est dans quiz.js, le style dans quiz-window.css.
document.body.insertAdjacentHTML(
  "beforeend",
  `<dialog id="modal-quiz" class="modal sheet first quiz" aria-labelledby="quiz-title">
  <form method="dialog" class="sheet__head">
    <button id="quiz-back" class="btn btn--ghost sheet__back hidden" type="button" aria-label="Question précédente"><svg class="ico" aria-hidden="true"><use href="#i-back"></use></svg></button>
    <div><p id="quiz-count" class="muted"></p><h2 id="quiz-title" tabindex="-1" autofocus class="first__title"></h2><p id="quiz-sub" aria-live="polite"></p></div>
    <button value="cancel" aria-label="Fermer"></button>
  </form>
  <div id="quiz-body" class="first__body"></div>
  <div class="quiz__down"><button id="quiz-down" class="hidden" type="button" aria-label="Voir la suite"><svg class="ico" aria-hidden="true"><use href="#i-down"></use></svg></button></div>
  <div id="quiz-actions" class="first__actions"></div>
</dialog>`
);

document.querySelector(".header").insertAdjacentHTML(
  "beforebegin",
  `<section id="start-banner" class="start hidden" aria-labelledby="start-title">
  <span class="start__art" aria-hidden="true"><svg class="ico start__film"><use href="#i-film"></use></svg><svg class="ico start__livre"><use href="#i-book"></use></svg><svg class="ico start__heart"><use href="#i-heart"></use></svg><svg class="ico start__ai"><use href="#i-sparkle"></use></svg></span>
  <div><h2 id="start-title">Pour commencer</h2><p class="muted">Tes goûts en 5 questions, et des idées à voir et à lire !</p></div>
  <button id="start-go" class="start__go" type="button" aria-label="Commencer le questionnaire"><span aria-hidden="true">→</span></button>
  <button id="start-close" class="btn btn--ghost" type="button" aria-label="Fermer"><svg class="ico" aria-hidden="true"><use href="#i-close"></use></svg></button>
</section>`
);
