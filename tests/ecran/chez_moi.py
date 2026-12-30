# Chez moi / À avoir : sélecteur sur la ligne du filtre, panier, bulle vide, fiche et sélection.
exec(open(ICI+'/_photo.py').read())
def w(i,status,owned=False):
    return {'id':str(i),'universe':'livre','title':f'Titre {i}','status':status,'tmdb_id':None,'tmdb_url':None,'poster_url':None,'progress':0,'total':300,'data_json':json.dumps({'owned':True} if owned else {}),'updated_at':'2026-01-01 00:00:00'}
works=[w(0,'a_voir'),w(1,'a_voir'),w(2,'a_voir'),w(3,'termine'),w(4,'termine')]; sent=[]
def handle(route):
    r=route.request; p=r.url.split('https://x.test')[1].split('?')[0]
    j=lambda d:route.fulfill(body=json.dumps(d),content_type='application/json')
    if p=='/api/works': return j(works)
    if p=='/api/works/owned':
        d=r.post_data_json; sent.append(d)
        for x in works:
            if x['id'] in d['ids']: x['data_json']=json.dumps({'owned':True} if d['owned'] else {})
        return j({'ok':True})
    if p=='/api/reflections': return j([{'id':'r','work_id':'3','content':'Vu','created_at':'2026-01-01 00:00:00'}])
    if p=='/api/settings': return j({'ai_notice':'oui','tour':'oui','recap':'jamais','revisit':'non','portrait_signal':'off'})
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':360,'height':760},device_scale_factor=2); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/'); pg.wait_for_timeout(1800)
    pg.click('[data-universe=livre]'); pg.click('[data-view=a_voir]')
    assert not pg.is_visible('#owned-seg') and not pg.locator('.card__badge').count(), 'rien tant que rien n’est coché'
    pg.click('.card >> nth=0'); pg.wait_for_timeout(400)
    assert pg.is_visible('#detail-sheet .shop__open'); pg.click('#btn-owned'); pg.wait_for_timeout(500)
    assert sent[-1]=={'ids':['0'],'owned':True} and pg.is_visible('.owned-done'), 'animation'
    pg.wait_for_timeout(2300); assert not pg.locator('#btn-owned, .owned-done').count() and not pg.is_visible('#detail-sheet .shop__open')
    pg.screenshot(path=SORTIE+'chez_fiche.png'); pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
    assert pg.locator('#owned-seg button').all_inner_texts()==['Tout (3)','Chez moi (1)','À avoir (2)']
    assert pg.locator('.card__badge--wanted').count()==2
    seg=pg.locator('#owned-seg').bounding_box(); btn=pg.locator('#btn-filter').bounding_box()
    assert abs((seg['y']+seg['height']/2)-(btn['y']+btn['height']/2))<6 and btn['x']>seg['x']+seg['width'], 'une seule ligne'
    assert pg.evaluate("[...document.querySelectorAll('#owned-seg button')].every(b=>b.scrollWidth<=b.clientWidth)"), 'libellés entiers à 360'
    assert pg.locator('#owned-seg .ico').count()==1 and pg.locator('#owned-seg button >> nth=2').locator('.ico').count()==1, 'panier sur À avoir seulement'
    pg.screenshot(path=SORTIE+'chez_tout.png')
    pg.click('#owned-seg >> text=Chez moi'); assert pg.locator('.card').count()==1
    pg.click('#owned-seg >> text=À avoir'); assert pg.locator('.card').count()==2
    pg.screenshot(path=SORTIE+'chez_avoir.png')
    pg.click('#btn-filter'); assert pg.inner_text('#filter-apply')=='Voir les 2 livres'; pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    # Le filtre suit d'un choix à l'autre, et les compteurs en tiennent compte.
    pg.click('#owned-seg >> text=Tout'); pg.click('#btn-filter'); pg.fill('#filter-title','Titre 2'); pg.keyboard.press('Tab'); pg.click('#filter-apply'); pg.wait_for_timeout(500)
    for choix,n in (('Tout',1),('Chez moi',0),('À avoir',1)):
        pg.click(f'#owned-seg >> text={choix}'); pg.wait_for_timeout(200)
        assert pg.locator('.card').count()==n and pg.locator('#filter-tags .tag').is_visible(), choix
        pg.screenshot(path=SORTIE+f'filtre_{n}_{choix[0]}.png',clip={'x':0,'y':0,'width':360,'height':520})
    assert pg.locator('#owned-seg button').all_inner_texts()==['Tout (1)','Chez moi (0)','À avoir (1)']
    pg.click('#filter-tags .tag'); pg.click('#owned-seg >> text=À avoir'); pg.wait_for_timeout(300)
    card=pg.locator('.card >> nth=0').bounding_box(); pg.mouse.move(card['x']+30,card['y']+60); pg.mouse.down(); pg.wait_for_timeout(800); pg.mouse.up(); pg.wait_for_timeout(300)
    assert pg.inner_text('#selection-owned')=='Chez moi'; pg.click('#selection-owned'); pg.wait_for_timeout(800)
    assert sent[-1]['owned'] is True and pg.locator('.card').count()==1
    pg.click('[data-view=termine]'); pg.wait_for_timeout(400)
    assert pg.locator('.card__badge--quiet').count()==1 and pg.locator('.card[data-work="4"] .card__badge--quiet').count()==1 and not pg.is_visible('#owned-seg')
    pg.screenshot(path=SORTIE+'chez_termines.png')
    pg.click('#btn-open-add'); pg.wait_for_timeout(400); assert not errs, errs
    print('chez moi : vérifié'); b.close()
