# Onglet Fiche : synopsis ou résumé nommé, proposition à part, affiche à agrandir, lien lisible.
exec(open(ICI+'/_photo.py').read())
def w(i,u,t,m): return dict(id=i,universe=u,title=t,status='a_voir',progress=0,total=300,tmdb_url='https://www.bnf.fr/x',poster_url='/c.png',data_json=json.dumps(m),updated_at='2026-12-01 10:00:00')
db=[dict(w('3','livre','Ubik',{'rating':4,'format':'Poche','synopsis':'Une longue histoire. '*60}),status='en_cours',progress=40), w('1','livre','Dune',{'synopsis':'Une planète de sable.','why':'Tu as noté que le pouvoir corrompt.','whyFrom':'D\'après ta note sur Ubik'}), w('2','film','Arrival',{'synopsis':'Des visiteurs.'})]
def handle(route):
    u=route.request.url.split('https://x.test')[1]; p=u.split('?')[0]
    j=lambda d:route.fulfill(body=json.dumps(d),content_type='application/json')
    if p=='/api/works': return j(db)
    if p=='/c.png': return route.fulfill(path=SORTIE+'c.png',content_type='image/png')
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=RACINE+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':844}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/')
    t=lambda:pg.wait_for_timeout(500)
    pg.click('.tabs__btn[data-universe=livre]'); pg.click('[data-view=a_voir]'); t(); pg.screenshot(path=SORTIE+'fiche-liste.png')
    pg.click('.card'); t()
    assert pg.inner_text('#modal-detail .tech-sheet__synopsis strong')=='Résumé'
    assert pg.locator('#modal-detail .tech-sheet__synopsis').bounding_box()['y'] < pg.locator('#modal-detail .why').bounding_box()['y'], 'proposition avant le résumé'
    # La fenêtre prend la couleur neutre des réglages.
    assert pg.evaluate("""(()=>{const a=document.querySelector('#detail-sheet a[target]'),t=document.createElement('span');t.style.color='var(--neutral-accent)';a.parentElement.append(t);const ok=getComputedStyle(a).color===getComputedStyle(t).color;t.remove();return ok})()""")
    pg.screenshot(path=SORTIE+'fiche.png')
    pg.click('#btn-zoom'); t(); assert pg.is_visible('#zoom-img') and pg.locator('#zoom-img').bounding_box()['width']>300
    pg.screenshot(path=SORTIE+'fiche-zoom.png')
    pg.click('#zoom-img'); t(); assert not pg.is_visible('#zoom-img') and pg.is_visible('#modal-detail'), 'la fiche doit rester ouverte'
    pg.keyboard.press('Escape'); t()
    pg.click('.tabs__btn[data-universe=film]'); t(); pg.click('.card'); t()
    assert pg.inner_text('#modal-detail .tech-sheet__synopsis strong')=='Synopsis' and not pg.query_selector('#modal-detail .why')
    pg.keyboard.press('Escape'); pg.click('.tabs__btn[data-universe=livre]'); pg.click('[data-view=en_cours]'); t()
    assert not pg.query_selector('.card__stars'), 'note affichée sur une œuvre en cours'
    pg.click('.card'); t()
    assert 'Format' not in pg.inner_text('#detail-sheet')
    a,c=[pg.locator('#detail-sheet .fact').nth(i).bounding_box() for i in (0,1)]; assert a['y']==c['y'], 'une seule donnée par ligne'
    assert pg.is_visible('#detail-sheet .more-text') and not pg.is_visible('#quick-stars') and pg.is_visible('#quick-progress') and not pg.is_visible('#quick-submit')
    box=pg.locator('#form-quick-progress').bounding_box(); assert box['y']+box['height']<=845, 'mise à jour rapide hors écran'
    pg.screenshot(path=SORTIE+'fiche-encours.png')
    h=pg.locator('#modal-detail .tech-sheet__synopsis p').bounding_box()['height']; pg.click('#detail-sheet .more-text'); assert pg.locator('#modal-detail .tech-sheet__synopsis p').bounding_box()['height']>h and pg.inner_text('#detail-sheet .more-text')=='Voir moins'
    pg.fill('#quick-progress','55'); assert pg.is_visible('#quick-submit')
    pg.click('[data-quick-status=termine]'); assert pg.is_visible('#quick-stars') and not pg.is_visible('#quick-progress')
    pg.screenshot(path=SORTIE+'fiche-termine.png')
    print('fiche : vérifiée',errs); b.close()
