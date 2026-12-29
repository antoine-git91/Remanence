// Thème sombre, clair ou automatique, mémorisé sur l'appareil. Script classique, chargé avant l'affichage.
(() => {
  const KEY = "remanence-theme";
  const phone = matchMedia("(prefers-color-scheme: light)");
  let choice = "sombre";
  try {
    choice = localStorage.getItem(KEY) || choice;
  } catch {}
  function apply() {
    const theme = choice === "clair" || (choice === "auto" && phone.matches) ? "clair" : "sombre";
    document.documentElement.dataset.theme = theme;
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) meta = document.head.appendChild(Object.assign(document.createElement("meta"), { name: "theme-color" }));
    meta.content = theme === "clair" ? "#f7f7f9" : "#0f1115";
  }
  window.remanenceTheme = {
    get: () => choice,
    set(value) {
      choice = value;
      try {
        localStorage.setItem(KEY, value);
      } catch {}
      apply();
    },
  };
  phone.addEventListener("change", apply);
  apply();
})();
