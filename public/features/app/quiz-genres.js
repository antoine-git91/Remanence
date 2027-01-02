// Les genres du questionnaire. Pour TMDb : `ids` (ses genres) et, pour un genre précis, `word` (son mot-clé).
const DRAMA = [18];
const CRIME = [80];
const SF = [878];
const FANTASY = [14];
const COMEDY = [35];
const ADVENTURE = [12];

const precise = (name, ids, word) => ({ name, ids, word });

export const GENRES = [
  { name: "Drame", ids: DRAMA, precise: [
    precise("Psychologique", DRAMA, "psychological drama"),
    precise("Drame familial", DRAMA, "family relationships"),
    precise("Histoire d'amour", [18, 10749]),
    precise("Passage à l'âge adulte", DRAMA, "coming of age"),
    precise("Historique", [18, 36]),
    precise("Social", DRAMA, "social drama"),
  ] },
  { name: "Policier", ids: CRIME, precise: [
    precise("Thriller psychologique", [80, 53], "psychological thriller"),
    precise("Polar nordique", CRIME, "nordic noir"),
    precise("Roman noir", CRIME, "film noir"),
    precise("Enquête", [80, 9648]),
    precise("Braquage", CRIME, "heist"),
  ] },
  { name: "Science-fiction", ids: SF, precise: [
    precise("Cyberpunk", SF, "cyberpunk"),
    precise("Space opera", SF, "space opera"),
    precise("Dystopie", SF, "dystopia"),
    precise("Voyage dans le temps", SF, "time travel"),
  ] },
  { name: "Fantastique", ids: FANTASY, precise: [
    precise("Gothique", [27], "gothic"),
    precise("Horreur", [27]),
    precise("Fantasy", FANTASY),
    precise("Conte", FANTASY, "fairy tale"),
  ] },
  { name: "Comédie", ids: COMEDY, precise: [
    precise("Romantique", [35, 10749]),
    precise("Absurde", COMEDY, "absurdism"),
    precise("Satire", COMEDY, "satire"),
    precise("Humour noir", COMEDY, "dark comedy"),
  ] },
  { name: "Aventure", ids: ADVENTURE, precise: [
    precise("Voyage", ADVENTURE, "travel"),
    precise("Survie", ADVENTURE, "survival"),
    precise("Cape et d'épée", ADVENTURE, "swashbuckler"),
    precise("Espionnage", ADVENTURE, "spy"),
  ] },
];

export const MAX_GENRES = 3;

export const broadOf = (name) => GENRES.find((g) => g.name === name || g.precise.some((p) => p.name === name));
// Pour l'IA, un genre précis part avec son grand genre, sans que l'écran le montre.
export const withBroad = (names) =>
  names.map((name) => {
    const broad = broadOf(name);
    return !broad || broad.name === name ? name : `${name} (${broad.name})`;
  });
export const genreOf = (name) => {
  const broad = broadOf(name);
  return broad.name === name ? broad : broad.precise.find((p) => p.name === name);
};

// Touche un genre : le retire, ou l'ajoute (trois au plus). Un genre précis remplace son grand genre, et inversement.
export function toggleGenre(chosen, name) {
  if (chosen.includes(name)) return chosen.filter((n) => n !== name);
  const broad = broadOf(name);
  const replaced = broad.name === name ? broad.precise.map((p) => p.name) : [broad.name];
  const rest = chosen.filter((n) => !replaced.includes(n));
  return rest.length < MAX_GENRES ? [...rest, name] : chosen;
}
