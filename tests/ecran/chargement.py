# Tant que les œuvres arrivent, les figures tournent ; la liste les remplace.
import json,mimetypes
from playwright.sync_api import sync_playwright
root=RACINE
attente=[]
work=dict(id='1',universe='film',title='Titre',status='en_cours',progress=1,total=100,data_json='{}',updated_at='2026-12-28 10:00:00')
def handle(route):
    p=route.request.url.split('https://x.test')[1].split('?')[0]
    j=lambda d:route.fulfill(body=json.dumps(d),content_type='application/json')
    if p=='/api/works' and not attente: return attente.append(route)
    if p=='/api/works': return j([work])
    if p=='/api/settings': return j({'ai_notice':'oui','tour':'oui','recap':'jamais'})
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':760}); pg.route('https://x.test/**',handle); pg.goto('https://x.test/')
    pg.wait_for_timeout(1500)
    figure=pg.locator('#works-grid svg.figures'); assert figure.count()==1 and figure.is_visible()
    avant=figure.inner_html(); pg.wait_for_timeout(900); assert figure.inner_html()!=avant, 'la figure ne bouge pas'
    pg.screenshot(path=SORTIE+'chargement.png')
    attente[0].fulfill(body=json.dumps([work]),content_type='application/json'); pg.wait_for_timeout(500)
    assert pg.locator('#works-grid svg.figures').count()==0 and pg.locator('#works-grid .card').count()==1
    print('chargement : vérifié'); b.close()
