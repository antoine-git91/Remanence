# Première connexion : la visite puis la notice ; on la revoit depuis l'Aide ; la déconnexion est dans le profil.
import json,mimetypes
from playwright.sync_api import sync_playwright
root=RACINE; reglages={'ai_notice':'non','tour':'non','recap':'jamais'}
def handle(route):
    r=route.request; p=r.url.split('https://x.test')[1].split('?')[0]
    j=lambda d:route.fulfill(body=json.dumps(d),content_type='application/json')
    if p=='/api/me': return j({'name':'marie','owner':False})
    if p=='/api/settings':
        if r.method=='POST': x=r.post_data_json; reglages[x['key']]=x['value']
        return j(reglages)
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':360,'height':640}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/')
    pg.wait_for_selector('#modal-tour[open]'); assert not pg.is_visible('#modal-ai') and not pg.is_visible('#tour-prev')
    for n in range(4):
        pg.wait_for_timeout(300)
        assert pg.evaluate("document.getElementById('tour-img').naturalWidth>0"), n
        assert pg.is_visible('#tour-next')
        boite=pg.locator('#tour-next').bounding_box(); assert boite['y']+boite['height']<=640, 'bouton hors écran'
        if n==0: pg.screenshot(path=SORTIE+'visite.png')
        pg.click('#tour-next')
    pg.wait_for_selector('#modal-ai[open]'); assert reglages['tour']=='oui'
    pg.click('#modal-ai .btn--primary'); pg.wait_for_timeout(500); assert reglages['ai_notice']=='oui'; pg.reload(); pg.wait_for_timeout(600); assert not pg.is_visible('#modal-tour')
    pg.click('#btn-help'); pg.click('#btn-tour'); assert pg.is_visible('#modal-tour') and not pg.is_visible('#modal-help')
    pg.click('#tour-skip'); assert not pg.is_visible('#modal-tour')
    assert pg.locator('#btn-logout-header').count()==0
    pg.click('#btn-profile'); pg.wait_for_timeout(500); assert pg.inner_text('.account-bar strong').lower()=='marie' and pg.locator('#btn-logout').count()==0 and pg.locator('#stats-panel [role=tab]').count()==0
    assert 'Mon bilan' in pg.inner_text('#stats-panel')
    pg.click('#btn-settings'); pg.wait_for_timeout(300); assert pg.is_visible('#btn-logout') and pg.inner_text('#btn-page-back').strip()=='Retour au profil'
    pg.click('#btn-page-back'); pg.wait_for_timeout(300); assert pg.is_visible('#btn-settings') and pg.inner_text('#btn-page-back').strip()=='Retour à la liste'
    pg.click('#btn-settings'); pg.click('#btn-profile'); pg.wait_for_timeout(300); assert pg.is_visible('#btn-settings')
    pg.go_back(); pg.wait_for_timeout(300); assert pg.is_visible('.tabs'); pg.click('#btn-profile'); pg.wait_for_timeout(300)
    pg.screenshot(path=SORTIE+'profil.png')
    assert not errs, errs; print('visite et profil : vérifiés'); b.close()
