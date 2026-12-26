// Point d'entrée : chaque module branche ses propres boutons.
import { loadWorks } from "./library.js";
import "./features/stats.js";
import "./features/journal.js";
import "./features/reco.js";
import "./features/reminders.js";
import "./features/photo.js";
import "./features/enrich.js";
import "./features/form.js";
import "./features/search.js";
import "./features/detail.js";
import "./features/reflections.js";
import "./features/coach.js";

loadWorks();
