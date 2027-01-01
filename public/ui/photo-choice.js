// D'où vient la photo : l'appareil ou la galerie. Une seule fenêtre (#modal-photo) et deux champs fichier,
// pour tous ceux qui demandent une photo. Chaque demande dit où va le fichier choisi.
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
