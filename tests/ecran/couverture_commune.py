exec(open(ICI+'/_photo.py').read())
base={'tmdb_id':None,'tmdb_url':None,'progress':0,'total':300,'updated_at':'2026-01-01 00:00:00','universe':'livre','status':'a_voir','data_json':'{}'}
works=[{**base,'id':'a','title':'Sans image','poster_url':None},{**base,'id':'b','title':'Image cassée','poster_url':'https://x.test/casse.jpg'}]
def handle(route):
    r=route.request; u=r.url.split('https://x.test')[1]; p=u.split('?')[0]
    j=lambda d:route.fulfill(status=200,body=json.dumps(d),content_type='application/json')
    if p=='/casse.jpg': return route.fulfill(status=404,body='')
    if p=='/api/works': return j(works)
    if p=='/api/books/search': return j({'results':[{'title':'Dune','author':'Frank Herbert','sourceUrl':'https://s','posterUrl':''}]})
    if p=='/api/settings': return j({'news_seen':'2.5','ai_notice':'oui','tour_seen':'oui'})
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':844},device_scale_factor=2); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/'); t=lambda:pg.wait_for_timeout(700); t()
    pg.click('[data-universe=livre]'); t(); pg.click('[data-view=a_voir]'); t()
    # Sans image ou image cassée : la même icône, à la place de l'affiche.
    assert pg.locator('.card .card__poster.cover use[href="#i-book"]').count()==2 and not pg.locator('.card img').count()
    box=pg.locator('.card__poster.cover').first.bounding_box(); assert box['height']>box['width']*1.3, box
    pg.screenshot(path=SORTIE+'cc-grille.png')
    pg.click('#btn-open-add'); t(); pg.fill('#search-q','dune'); pg.press('#search-q','Enter'); t(); t()
    box=pg.locator('.book-result__empty.cover').bounding_box(); assert round(box['width'])==56, box
    pg.screenshot(path=SORTIE+'cc-recherche.png')
    assert not errs, errs
    print('couverture commune : ok')
    b.close()
