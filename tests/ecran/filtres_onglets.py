# Filtres par onglet : À découvrir, En cours à partir de six œuvres, sans note hors Terminés.
import json,mimetypes
from playwright.sync_api import sync_playwright
root=RACINE
def w(i,status,genre,universe='livre'):
    return dict(id=str(i),universe=universe,title=f'Titre {i}',status=status,progress=1,total=200,data_json=json.dumps({'genre':genre,'creators':{'author':'Anne Martin' if i<2 else 'Paul Durand'}}),updated_at='2026-12-28 10:00:00')
works=[w(i,'a_voir','Policier' if i<3 else 'Roman') for i in range(8)]+[w(20+i,'en_cours','Roman') for i in range(5)]+[w(40,'termine','Essai')]
def handle(route):
    p=route.request.url.split('https://x.test')[1].split('?')[0]
    j=lambda d:route.fulfill(body=json.dumps(d),content_type='application/json')
    if p=='/api/works': return j(works)
    if p=='/api/me': return j({'name':'marie','owner':False})
    if p=='/api/settings': return j({'ai_notice':'oui','tour':'oui','recap':'jamais','cheer':'sobre','coach':'complice'})
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':800}); pg.route('https://x.test/**',handle); pg.goto('https://x.test/')
    pg.wait_for_timeout(1300); pg.click('[data-universe=livre]')
    assert not pg.is_visible('#filter-bar'), 'cinq en cours : pas de filtre'
    pg.click('[data-view=a_voir]'); pg.click('#btn-filter')
    assert not pg.is_visible('#filter-rating') and pg.locator('#filter-genre button').all_inner_texts()==['Policier','Roman']
    assert pg.inner_text('#filters-title')=='Filtrer les livres' and pg.inner_text('#filter-apply')=='Voir les 8 livres'
    # Deux champs, chacun ses propositions
    assert pg.inner_text('#filter-author-label')=='Auteur' and pg.evaluate("document.activeElement.tagName")=='BUTTON', 'le clavier ne s’ouvre pas tout seul'
    pg.fill('#filter-title','titre'); assert pg.locator('#filter-title-suggest .filters__option').count()==4 and not pg.is_visible('#filter-genre')
    pg.fill('#filter-title',''); pg.fill('#filter-author','mar'); assert '2 livres' in pg.inner_text('#filter-author-suggest')
    pg.screenshot(path=SORTIE+'filtre_saisie.png'); pg.click('.filters__option')
    assert pg.input_value('#filter-author')=='Anne Martin' and pg.inner_text('#filter-apply')=='Voir les 2 livres' and pg.is_visible('#filter-genre')
    pg.fill('#filter-title','Titre 1'); assert pg.inner_text('#filter-apply')=='Voir le livre'
    pg.click('#filter-reset'); assert pg.input_value('#filter-author')=='' and pg.inner_text('#filter-apply')=='Voir les 8 livres'
    # Toucher à côté ferme sans rien appliquer
    pg.click('#filter-genre >> text=Policier'); pg.mouse.click(195,30); pg.wait_for_timeout(400); assert not pg.is_visible('#modal-filters') and pg.locator('.card:visible').count()==8
    # Tirer la poignée : trop peu, elle reste ; assez, elle se ferme
    pg.click('#btn-filter'); pg.wait_for_timeout(450); h=pg.locator('#modal-filters .sheet__head').bounding_box()
    def tirer(d):
        pg.mouse.move(h['x']+180,h['y']+8); pg.mouse.down(); pg.mouse.move(h['x']+180,h['y']+8+d,steps=5); pg.mouse.up(); pg.wait_for_timeout(300)
    tirer(40); assert pg.is_visible('#modal-filters')
    pg.screenshot(path=SORTIE+'filtre_ouvert.png')
    tirer(200); assert not pg.is_visible('#modal-filters')
    # La poignée est au-dessus de la fenêtre et se tire aussi
    pg.click('#btn-filter'); pg.wait_for_timeout(450); box=pg.locator('#modal-filters').bounding_box()
    pg.mouse.move(box['x']+box['width']/2,box['y']-10); pg.mouse.down(); pg.mouse.move(box['x']+box['width']/2,box['y']+200,steps=5); pg.mouse.up(); pg.wait_for_timeout(300)
    assert not pg.is_visible('#modal-filters')
    pg.click('#btn-filter')
    pg.click('#filter-genre >> text=Policier'); pg.click('#filter-panel button[type=submit]'); assert pg.locator('.card:visible').count()==3
    pg.screenshot(path=SORTIE+'filtre_a_decouvrir.png')
    pg.click('[data-view=termine]'); assert pg.locator('.card:visible').count()==1 and pg.locator('#filter-tags .tag').count()==0, 'le filtre reste dans son onglet'
    pg.click('#btn-filter'); assert pg.is_visible('#filter-rating')
    pg.click('.filters__star >> nth=2'); assert pg.inner_text('#filter-apply')=='Aucun livre' and pg.is_disabled('#filter-apply')
    pg.screenshot(path=SORTIE+'filtre_termines.png'); pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    pg.click('[data-view=a_voir]'); assert pg.locator('.card:visible').count()==3
    pg.click('#filter-tags .tag'); assert pg.locator('.card:visible').count()==8
    works.append(w(25,'en_cours','Roman')); pg.reload(); pg.wait_for_timeout(700); pg.click('[data-universe=livre]')
    assert pg.is_visible('#btn-filter')
    pg.click('#btn-filter'); pg.fill('#filter-title','zzz'); assert pg.is_disabled('#filter-apply')
    print('filtres par onglet : vérifiés'); b.close()
