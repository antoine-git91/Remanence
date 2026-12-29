# Thème clair : choisi dans les réglages, gardé sur l'appareil, ou repris du téléphone.
import json,mimetypes
from playwright.sync_api import sync_playwright
root=RACINE
works=[dict(id=str(i),universe='film' if i%2 else 'livre',title=f'Titre {i}',status='en_cours' if i<4 else 'termine',progress=1,total=2,data_json=json.dumps({'genre':'Roman','rating':4,'finishedAt':'2026-10'}),updated_at='2026-12-01 10:00:00') for i in range(16)]
def handle(route):
    p=route.request.url.split('https://x.test')[1].split('?')[0]
    j=lambda d:route.fulfill(body=json.dumps(d),content_type='application/json')
    if p=='/api/works': return j(works)
    if p=='/api/me': return j({'name':'marie','owner':False})
    if p=='/api/settings': return j({'ai_notice':'oui','tour':'oui','recap':'jamais','cheer':'sobre','coach':'complice'})
    if p=='/api/persona': return j({})
    if p.startswith('/api/'): return j([])
    f={'/':'/index.html','/login':'/login.html'}.get(p,p)
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
fond="getComputedStyle(document.body).backgroundColor"
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':844},color_scheme='dark')
    pg.route('https://x.test/**',handle); pg.goto('https://x.test/'); pg.wait_for_timeout(700)
    assert pg.evaluate('document.documentElement.dataset.theme')=='sombre'
    pg.click('#btn-profile'); pg.click('#btn-settings'); pg.select_option('#pref-theme','clair')
    assert pg.evaluate('document.documentElement.dataset.theme')=='clair'
    pg.screenshot(path=SORTIE+'clair_reglages.png')
    pg.goto('https://x.test/'); pg.wait_for_timeout(700); assert pg.evaluate(fond)!='rgb(18, 15, 13)'
    pg.screenshot(path=SORTIE+'clair_liste.png')
    pg.locator('button:has-text("Terminés"):visible').first.click(); pg.wait_for_timeout(300); pg.screenshot(path=SORTIE+'clair_termines.png')
    pg.locator('.card:visible').first.click(); pg.wait_for_timeout(400); pg.screenshot(path=SORTIE+'clair_fiche.png'); pg.keyboard.press('Escape')
    pg.click('#btn-profile'); pg.wait_for_timeout(500); pg.screenshot(path=SORTIE+'clair_portrait.png')
    pg.click('[data-profile=bilan]'); pg.screenshot(path=SORTIE+'clair_bilan.png')
    pg.evaluate("window.remanenceTheme.set('auto')"); assert pg.evaluate('document.documentElement.dataset.theme')=='sombre'
    pg.emulate_media(color_scheme='light'); pg.wait_for_timeout(100); assert pg.evaluate('document.documentElement.dataset.theme')=='clair'
    pg.goto('https://x.test/login'); pg.wait_for_timeout(3200); assert pg.evaluate(fond)=='rgb(15, 17, 21)'
    pg.screenshot(path=SORTIE+'clair_connexion.png')
