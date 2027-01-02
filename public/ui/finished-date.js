// Saisie de la date de fin : mois facultatif et année. Le champ caché garde la valeur enregistrée.
const option = (value, label) => new Option(label, value);

// Branche deux listes et un champ caché ; renvoie de quoi y mettre une date.
export function finishedDate(input, month, year) {
  const thisYear = new Date().getFullYear();
  month.append(option("", "Mois (facultatif)"), ...Array.from({ length: 12 }, (_, i) => option(String(i + 1).padStart(2, "0"), new Date(2000, i, 15).toLocaleDateString("fr-FR", { month: "long" }))));
  year.append(option("", "Année inconnue"), ...Array.from({ length: thisYear - 1949 }, (_, i) => option(String(thisYear - i), String(thisYear - i))));

  function compose(changed) {
    // Un mois sans année : celle en cours.
    if (changed === month && month.value && !year.value) year.value = String(new Date().getFullYear());
    if (!year.value) month.value = "";
    input.value = year.value && month.value ? `${year.value}-${month.value}` : year.value;
  }
  month.addEventListener("change", () => compose(month));
  year.addEventListener("change", () => compose(year));

  return (value) => {
    input.value = value || "";
    const [y = "", m = ""] = input.value.split("-");
    if (y && ![...year.options].some((o) => o.value === y)) year.append(option(y, y));
    year.value = y;
    month.value = m;
  };
}

// La date du formulaire d'ajout et de modification.
const field = document.getElementById("work-finished");
export const setFinished = finishedDate(field, document.getElementById("finished-month"), document.getElementById("finished-year"));
// Un champ caché n'est pas vidé par form.reset() : on le fait ici.
field.form.addEventListener("reset", () => setFinished(""));
