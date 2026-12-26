// Open Library fournit des sujets libres en anglais : on les ramène à quelques genres.
const FICTION_GENRES = [
  ["Bande dessinée", /comic|graphic novel|bandes dessinées|manga/i],
  ["Science-fiction", /science fiction|science-fiction|dystopia/i],
  ["Fantasy", /fantasy/i],
  ["Policier", /detective|mystery|crime fiction|police/i],
  ["Thriller", /thriller|suspense/i],
  ["Horreur", /horror/i],
  ["Romance", /love stories|romance fiction|fiction, romance/i],
  ["Roman historique", /historical fiction|fiction, historical/i],
  ["Poésie", /poetry|poésie/i],
  ["Théâtre", /^drama$|plays|théâtre/i],
];
const NONFICTION_GENRES = [
  ["Biographie", /biography|autobiography|memoirs/i],
  ["Philosophie", /philosophy|philosophie/i],
  ["Psychologie", /psychology|psychologie/i],
  ["Histoire", /^history|histoire/i],
  ["Sciences", /^science$|physics|biology|mathematics|astronomy/i],
];

export function bookGenre(subjects = []) {
  const rank = (genres) =>
    genres
      .map(([name, re]) => [name, subjects.filter((s) => re.test(s)).length])
      .filter(([, hits]) => hits > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map(([name]) => name);
  let found = rank(FICTION_GENRES);
  if (!found.length && !subjects.some((s) => /(^|[^-])\bfiction\b/i.test(s) && !/non-?fiction/i.test(s))) {
    found = rank(NONFICTION_GENRES);
  }
  if (!found.length && subjects.some((s) => /^fiction/i.test(s))) return "Roman";
  return found.join(", ");
}
