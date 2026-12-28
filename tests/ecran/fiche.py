# Onglet Fiche : synopsis ou résumé nommé, proposition à part, affiche à agrandir, lien lisible.
exec(open(ICI+'/_photo.py').read())
def w(i,u,t,m): return dict(id=i,universe=u,title=t,status='a_voir',progress=0,total=300,tmdb_url='https://www.bnf.fr/x',poster_url='/c.png',data_json=json.dumps(m),updated_at='2026-12-01 10:00:00')
db=[w('1','livre','Dune',{'synopsis':'Une planète de sable.','why':'Tu as noté que le pouvoir corrompt.','whyFrom':'D\'après ta note sur Ubik'}), w('2','film','Arrival',{'synopsis':'Des visiteurs.'})]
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
    assert pg.inner_text('.tech-sheet__synopsis strong')=='Résumé'
    assert pg.locator('.tech-sheet__synopsis').bounding_box()['y'] < pg.locator('.why').bounding_box()['y'], 'proposition avant le résumé'
    assert pg.evaluate("getComputedStyle(document.querySelector('#detail-sheet a[target]')).color")=='rgb(205, 212, 230)'
    pg.screenshot(path=SORTIE+'fiche.png')
    pg.click('#btn-zoom'); t(); assert pg.is_visible('#zoom-img') and pg.locator('#zoom-img').bounding_box()['width']>300
    pg.screenshot(path=SORTIE+'fiche-zoom.png')
    pg.click('#zoom-img'); t(); assert not pg.is_visible('#zoom-img') and pg.is_visible('#modal-detail'), 'la fiche doit rester ouverte'
    pg.keyboard.press('Escape'); t()
    pg.click('.tabs__btn[data-universe=film]'); t(); pg.click('.card'); t()
    assert pg.inner_text('.tech-sheet__synopsis strong')=='Synopsis' and not pg.query_selector('.why')
    print('fiche : vérifiée',errs); b.close()
