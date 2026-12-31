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
  // L'ouverture animée, pas depuis une notification. Au lancement et au rechargement : le R.
  // Juste après la connexion : la caméra, le livre et le crayon (voir features/welcome.js).
  // Elle reste le temps que les œuvres arrivent, et assez longtemps pour que le R finisse de s'assembler.
  const LIMIT = 8000;
  window.remanenceSplash = Promise.resolve();
  if (!location.search && location.pathname !== "/login" && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const root = document.documentElement;
    let welcome = false;
    try {
      welcome = sessionStorage.getItem("remanence-login") === "1";
      sessionStorage.removeItem("remanence-login");
    } catch {}
    const shown = welcome ? 2500 : 1500;
    window.remanenceSplashStart = performance.now();
    root.dataset.splash = welcome ? "welcome" : "";
    window.remanenceSplash = new Promise((resolve) => {
      const end = () => {
        root.dataset.splash = welcome ? "welcome out" : "out";
        resolve();
      };
      document.addEventListener("app-ready", () => setTimeout(end, Math.max(0, shown - (performance.now() - window.remanenceSplashStart))), { once: true });
      // Quoi qu'il arrive, on ne reste pas bloqué devant.
      setTimeout(end, LIMIT);
    });
  }
})();
