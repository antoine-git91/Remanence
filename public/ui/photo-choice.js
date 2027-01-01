// D'où vient la photo : l'appareil ou la galerie. Une seule fenêtre (#modal-photo) et deux champs fichier,
// pour tous ceux qui demandent une photo. Chaque demande dit où va le fichier choisi.
document.body.insertAdjacentHTML(
  "beforeend",
  `<dialog id="modal-photo" class="modal sheet">
  <form method="dialog" class="sheet__head">
    <h2>Ajouter par photo</h2>
    <button class="btn btn--ghost" value="cancel" aria-label="Fermer"><svg class="ico" aria-hidden="true"><use href="#i-close"></use></svg></button>
  </form>
  <div class="modal__body photo-choices">
    <small class="muted privacy"><svg class="ico ico--lead" aria-hidden="true"><use href="#i-lock"></use></svg> La photo est envoyée à l'IA de Google : n'y mets jamais de données personnelles (nom, adresse, santé…).</small>
    <button id="btn-photo-camera" class="btn" type="button"><svg class="ico ico--lead" aria-hidden="true"><use href="#i-camera"></use></svg> Prendre une photo</button>
    <button id="btn-photo-upload" class="btn" type="button"><svg class="ico ico--lead" aria-hidden="true"><use href="#i-image"></use></svg> Importer une image</button>
  </div>
</dialog>
<input id="photo-camera-input" type="file" accept="image/*" capture="environment" hidden />
<input id="photo-upload-input" type="file" accept="image/*" hidden />`
);

const modal = document.getElementById("modal-photo");
const title = modal.querySelector("h2");
const camera = document.getElementById("photo-camera-input");
const gallery = document.getElementById("photo-upload-input");
let usual = () => {};
let then = usual;

// Ce qu'on fait d'une photo quand la demande ne le précise pas : la lire pour l'ajouter.
export function onPhoto(handler) {
  usual = then = handler;
}

export function choosePhoto(heading = "Ajouter par photo", onFile = usual) {
  title.textContent = heading;
  then = onFile;
  modal.showModal();
}

// L'appareil photo directement, sans passer par la fenêtre.
export function takePhoto() {
  then = usual;
  camera.click();
}

for (const [button, input] of [["btn-photo-camera", camera], ["btn-photo-upload", gallery]]) {
  document.getElementById(button).addEventListener("click", () => {
    input.click();
    modal.close();
  });
  input.addEventListener("change", () => {
    const file = input.files?.[0];
    input.value = "";
    if (file) then(file);
  });
}
