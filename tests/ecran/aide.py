# L'aide s'ouvre depuis l'en-tête, qui tient sur une ligne même avec un long prénom.
import json,mimetypes
from playwright.sync_api import sync_playwright
root=RACINE
def handle(route):
    p=route.request.url.split('https://x.test')[1].split('?')[0]
    j=lambda d:route.fulfill(body=json.dumps(d),content_type='application/json')
    if p=='/api/me': return j({'name':'jeanne-marie','owner':False})
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); errs=[]
    for largeur in (360,390):
        pg=b.new_page(viewport={'width':largeur,'height':780}); pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.route('https://x.test/**',handle); pg.goto('https://x.test/'); pg.wait_for_timeout(600)
        hauts=pg.eval_on_selector_all('.bar button:not(.fab)','l=>l.map(e=>Math.round(e.getBoundingClientRect().top))')
        assert len(set(hauts))==1 and pg.evaluate('document.documentElement.scrollWidth')<=largeur, (largeur,hauts)
        pg.screenshot(path=SORTIE+f'entete-{largeur}.png')
    pg.click('#btn-profile'); pg.click('#btn-help'); assert pg.is_visible('#modal-help')
    pg.click('summary:has-text("La cloche")'); assert pg.is_visible('text=Activer les relances du coach :')
    pg.screenshot(path=SORTIE+'aide.png')
    assert not errs, errs; print('aide : vérifiée'); b.close()
