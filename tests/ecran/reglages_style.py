# Les couleurs des univers, de l'IA et les réglages communs ne s'écrivent que dans styles/tokens.css.
from pathlib import Path
public = Path(RACINE)
reserve = ['#f0a04b', '#8db9ee', '#9a5200', '#1f5c9e', '#2f3a56', '#cdd4e6', '#0b1020', '#b98cff', '#ff7eb6', 'border-radius: 999px', 'border-radius: 8px']
for nom in ('style.css', 'sheet.css'):
    css = (public / nom).read_text().lower()
    trouve = [v for v in reserve if v in css]
    assert not trouve, f'{nom} : à remplacer par un réglage de tokens.css : {trouve}'
assert '/styles/tokens.css' in (public / 'index.html').read_text()
