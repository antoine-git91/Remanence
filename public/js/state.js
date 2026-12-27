// État partagé de l'application.

export const state = {
  /** @type {'film' | 'livre'} */
  universe: "film",
  /** Sous-onglet affiché. */
  view: "en_cours",
  fromSeries: "", // série d'où la fiche a été ouverte
  fromYear: null, // année du bilan d'où la fiche a été ouverte
  page: "", // "" (bibliothèque), "profile" ou "notifications"
  /** @type {any[]} toutes les œuvres, les deux univers confondus */
  allWorks: [],
  /** @type {any[]} œuvres affichées dans la grille */
  works: [],
  /** @type {any | null} œuvre ouverte dans la fiche */
  activeWork: null,
  /** Œuvre à rouvrir quand on quitte le formulaire de modification. */
  returnToId: null,
};
