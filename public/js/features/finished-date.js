// Saisie de la date de fin : mois facultatif et année. Le champ caché garde la valeur enregistrée.
const input = document.getElementById("work-finished");
const month = document.getElementById("finished-month");
const year = document.getElementById("finished-year");
const now = () => new Date();

const option = (value, label) => new Option(label, value);
month.append(option("", "Mois (facultatif)"), ...Array.from({ length: 12 }, (_, i) => option(String(i + 1).padStart(2, "0"), new Date(2000, i, 15).toLocaleDateString("fr-FR", { month: "long" }))));
year.append(option("", "Année inconnue"), ...Array.from({ length: now().getFullYear() - 1949 }, (_, i) => option(String(now().getFullYear() - i), String(now().getFullYear() - i))));

export function setFinished(value) {
  input.value = value || "";
  const [y = "", m = ""] = input.value.split("-");
  if (y && ![...year.options].some((o) => o.value === y)) year.append(option(y, y));
  year.value = y;
  month.value = m;
}

function compose(changed) {
  // Un mois sans année : celle en cours.
  if (changed === month && month.value && !year.value) year.value = String(now().getFullYear());
  if (!year.value) month.value = "";
  input.value = year.value && month.value ? `${year.value}-${month.value}` : year.value;
}
month.addEventListener("change", () => compose(month));
year.addEventListener("change", () => compose(year));
// Un champ caché n'est pas vidé par form.reset() : on le fait ici.
input.form.addEventListener("reset", () => setFinished(""));
