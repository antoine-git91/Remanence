# Couleurs, arrondis et tailles de texte se règlent dans styles/tokens.css, et nulle part ailleurs.
import re
from pathlib import Path
public = Path(RACINE)
for nom in ('style.css', 'ui/sheet.css'):
    css = (public / nom).read_text()
    couleurs = re.findall(r'[:\s,(](#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])|rgba?\([^)]*\))', css)
    assert not couleurs, f'{nom} : couleurs en dur, à prendre dans tokens.css : {couleurs}'
    # Arrondis : les réglages, le rond, ou les 2 px des barres fines.
    for v in re.findall(r'border-radius: ([^;}]+)', css):
        assert all(x in ('0', '2px', '50%') or x.startswith('var(--radius') for x in v.split()), f'{nom} : arrondi hors réglages : {v}'
    # Tailles : les paliers ; 1rem reste pour les champs de saisie.
    for v in re.findall(r'font-size: ([^;}]+)', css):
        assert v.strip() in ('0', '1rem') or v.startswith('var(--text-'), f'{nom} : taille hors paliers : {v}'
assert '/styles/tokens.css' in (public / 'index.html').read_text()
# Un composant de ui/ ne dépend ni d'un domaine de l'appli ni de l'API.
for f in (public / 'ui').glob('*.js'):
    imports = re.findall(r'from "([^"]+)"', f.read_text())
    assert not [i for i in imports if '/features/' in i or '/data/' in i], f'{f.name} dépend de l\'appli : {imports}'
