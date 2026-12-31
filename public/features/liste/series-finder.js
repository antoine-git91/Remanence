// Quand des titres se suivent, un rappel propose de les regrouper. Rien n'est enregistré sans confirmation.
import { openGroup } from "./series.js";
import { likelySeries } from "./series-rules.js";
import { state } from "../../js/core/state.js";

const KEY = "series-refused";

// Ce qu'on a écarté reste écarté sur cet appareil, tant que le groupe ne grandit pas.
function refused() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]");
  } catch {
    return [];
  }
}
function write(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(-50)));
  } catch {
    // Sans stockage, le rappel reviendra.
  }
}
const mark = (group) => `${group.works[0].universe}:${group.stem}:${group.works.length}`;

// Toutes catégories confondues : une suite à découvrir rejoint un tome déjà terminé.
export function seriesSuggestions() {
  const said = refused();
  return ["livre", "film"].flatMap((universe) =>
    likelySeries(state.allWorks.filter((w) => w.universe === universe))
      .filter((group) => !said.includes(mark(group)))
      .map((group) => {
        const n = group.works.length;
        const what = universe === "film" ? "film" : "tome";
        return {
          name: group.name,
          works: group.works,
          text: `« ${group.name} » : ${n} ${what}${n > 1 ? "s" : ""} qui semble${n > 1 ? "nt" : ""} former une série`,
          open: () => openGroup(group.works, () => {}, { name: group.name }),
          refuse: () => write([...refused(), mark(group)]),
          restore: () => write(refused().filter((m) => m !== mark(group))),
        };
      })
  );
}
