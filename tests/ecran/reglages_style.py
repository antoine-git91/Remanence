# Couleurs, arrondis et tailles de texte se règlent dans styles/tokens.css, et nulle part ailleurs.
import re
from pathlib import Path
public = Path(RACINE)
for nom in ['style.css', *(f'ui/{f.name}' for f in sorted((public / 'ui').glob('*.css')))]:
    css = (public / nom).read_text()
    couleurs = re.findall(r'[:\s,(](#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])|rgba?\([^)]*\))', css)
    assert not couleurs, f'{nom} : couleurs en dur, à prendre dans tokens.css : {couleurs}'
    # Arrondis : les réglages, le rond, ou les 2 px des barres fines.
    for v in re.findall(r'border-radius: ([^;}]+)', css):
        assert all(x in ('0', '2px', '50%') or x.startswith('var(--radius') for x in v.split()), f'{nom} : arrondi hors réglages : {v}'
    # Tailles : les paliers ; 1rem reste pour les champs de saisie.
    for v in re.findall(r'font-size: ([^;}]+)', css):
        assert v.strip() in ('0', '1rem') or v.startswith('var(--text-'), f'{nom} : taille hors paliers : {v}'
    # Les hauteurs à toucher ont leurs deux réglages.
    assert not re.search(r'min-(?:height|width): (?:2\.75|2\.9|3|3\.1)rem', css), f'{nom} : hauteur en dur, prendre --tap ou --tap-l'
assert '/styles/tokens.css' in (public / 'index.html').read_text()
# Un composant de ui/ ne dépend ni d'un domaine de l'appli ni de l'API.
for f in (public / 'ui').glob('*.js'):
    imports = re.findall(r'from "([^"]+)"', f.read_text())
    assert not [i for i in imports if '/features/' in i or '/data/' in i], f'{f.name} dépend de l\'appli : {imports}'
# Ailleurs aussi, les couleurs viennent de tokens.css. Seule la barre du téléphone et l'écran de
# lancement, lus avant toute feuille de style, sont écrits en dur : ils doivent suivre le fond.
for f in [*public.rglob('*.js'), *public.glob('*.html')]:
    if f.name == 'theme.js':
        continue
    texte = re.sub(r'<meta name="theme-color"[^>]*>', '', f.read_text())
    dur = re.findall(r'(?:"|:\s*)(#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3}))(?![\w-])', texte)
    assert not dur, f'{f.name} : couleurs en dur : {dur}'
jetons = (public / 'styles/tokens.css').read_text()
nuit = re.search(r'--night: (#\w+)', jetons)[1]
for nom in ('js/core/theme.js', 'manifest.webmanifest', 'login.html'):
    assert nuit in (public / nom).read_text(), f'{nom} ne suit plus le fond sombre'

# Les écrans n'enregistrent pas eux-mêmes : ils passent par js/actions/.
import pathlib,re
for f in pathlib.Path(RACINE,'features').rglob('*.js'):
    assert not re.search(r'\b(saveWork|deleteWork|setOwned)\b',f.read_text()), f'{f.name} enregistre sans passer par les actions'

# Une question avant d'agir passe par ui/ask.js, jamais par une boîte du navigateur.
for f in [*pathlib.Path(RACINE,'features').rglob('*.js'), *pathlib.Path(RACINE,'js').rglob('*.js'), *pathlib.Path(RACINE,'ui').rglob('*.js')]:
    assert not re.search(r'(?<![\w.])(confirm|prompt|alert)\(',f.read_text()), f'{f.name} ouvre une boîte du navigateur'
