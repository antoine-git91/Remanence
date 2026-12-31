# Barre en icônes avec « + » au centre, titre en haut, tris, « À commenter » et pastilles maison ou panier.
import json,mimetypes
from playwright.sync_api import sync_playwright
def w(i,title,status,added,finished='',owned=False):
    d={'addedAt':added,'owned':owned}
    if finished: d['finishedAt']=finished
    return dict(id=str(i),universe='livre',title=title,status=status,progress=1,total=200,poster_url=None,data_json=json.dumps(d),updated_at='2026-12-01 10:00:00')
works=[w(1,'Alpha','termine','2026-01-03 00:00:00','2026-02-01'),w(2,'Bravo','termine','2026-01-01 00:00:00','2026-05-01'),w(3,'Charlie','termine','2026-01-02 00:00:00','2026-03-01'),
       w(4,'Dune','a_voir','2026-01-01 00:00:00',owned=True),w(5,'Echo','a_voir','2026-01-05 00:00:00')]
def handle(route):
    p=route.request.url.split('https://x.test')[1].split('?')[0]
    j=lambda d:route.fulfill(body=json.dumps(d),content_type='application/json')
    if p=='/api/works': return j(works)
    if p=='/api/me': return j({'name':'demo'})
    if p=='/api/persona': return j({'title':'La lectrice des marges','text':'Tu cherches les récits qui laissent une question ouverte. '*12,'done':3,'date':'2026-12-30'})
    if p=='/api/reflections': return j([{'id':'n','work_id':'2','content':'Fort.','created_at':'2026-05-02 00:00:00'}])
    if p=='/api/settings': return j({'ai_notice':'oui','tour':'oui','recap':'jamais','revisit':'non','portrait_signal':'off','news_seen':'99.0'})
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=RACINE+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':360,'height':740}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/'); t=lambda:pg.wait_for_timeout(700); pg.wait_for_timeout(1500)
    pg.click('.bar [data-universe=livre]'); t()
    assert pg.inner_text('#page-title')=='Livres' and pg.is_visible('#page-title')
    milieu=lambda s:(lambda r:r['x']+r['width']/2)(pg.locator(s).bounding_box())
    assert abs(milieu('#btn-open-add')-180)<2, 'le + au centre'
    largeurs=[pg.locator(s).bounding_box()['width'] for s in ('.bar [data-universe=film]','.bar [data-universe=livre]','#btn-profile')]; assert max(largeurs)-min(largeurs)<8, largeurs
    titres=lambda:pg.locator('#works-grid .card__title').all_inner_texts()
    pg.click('[data-view=termine]'); t(); assert titres()==['Bravo','Charlie','Alpha'], titres()
    pg.click('#btn-filter'); pg.click('#filter-sort >> text=Titre'); pg.click('#filter-apply'); t()
    assert titres()==['Alpha','Bravo','Charlie'] and 'Tri : Titre' in pg.inner_text('#filter-tags')
    pg.click('#filter-tags .tag'); t(); assert titres()==['Bravo','Charlie','Alpha']
    pg.click('#btn-filter'); pg.click('#filter-uncommented button'); pg.click('#filter-apply'); t(); assert titres()==['Charlie','Alpha'], titres()
    pg.click('[data-view=a_voir]'); t(); assert titres()==['Echo','Dune'], titres()
    assert pg.locator('.card[data-work="4"] .card__badge--home').count()==1 and pg.locator('.card[data-work="5"] .card__badge--wanted').count()==1
    pg.click('#owned-seg >> text=Chez moi'); t(); assert not pg.locator('.card__badge--home').count()
    pg.click('#btn-profile'); t(); assert not pg.is_visible('#page-title') and not pg.is_visible('#btn-open-add')
    pg.click('#btn-profile'); t()
    pg.click('#btn-profile'); t()
    court=pg.locator('.persona__text').bounding_box()['height']; pg.click('.persona__more'); t()
    assert pg.locator('.persona__text').bounding_box()['height']>court*2 and pg.inner_text('.persona__more')=='Voir moins'
    pg.screenshot(path=SORTIE+'portrait_deplie.png'); pg.click('.persona__more'); t()
    pg.click('button:has-text("Réglages")'); t()
    assert pg.locator('.bar__dot').count()==1 and not pg.is_visible('#btn-open-add'), 'un point à la place du +'
    pg.screenshot(path=SORTIE+'menu_point.png')
    pg.click('.bar [data-universe=livre]'); t(); assert pg.is_visible('#btn-open-add') and not pg.locator('.bar__dot').count()
    print(errs); assert not errs
