exec(open(ICI+'/_photo.py').read())
def W(i,n,st,s='Dune',total=3): return {'id':i,'universe':'livre','title':f'{s} {n}','status':st,'tmdb_id':None,'tmdb_url':None,'poster_url':None,'progress':0,'total':0,'data_json':json.dumps({'series':{'name':s,'number':n,'total':total}}),'updated_at':'2026-01-01 00:00:00'}
w=[W('a',1,'termine'),W('b',2,'en_cours'),W('c',3,'a_voir'),W('d',1,'en_cours','Seule',3)]
def handle(route):
    u=route.request.url.split('https://x.test')[1]; p=u.split('?')[0]
    if p=='/api/works': return route.fulfill(body=json.dumps(w),content_type='application/json')
    if p.startswith('/api/'): return route.fulfill(body='[]',content_type='application/json')
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':844},device_scale_factor=2); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/')
    pg.click('[data-universe=livre]'); pg.wait_for_timeout(400)
    print([ (c.get_attribute('class'), c.inner_text().replace('\n',' | ')) for c in pg.locator('.card').all()])
    pg.screenshot(path=SORTIE+'p1.png')
    pg.click('.card--stack'); pg.wait_for_timeout(300); pg.screenshot(path=SORTIE+'p2.png')
    print(pg.inner_text('#series-progress'), pg.locator('.tile--here').count(), pg.locator('.tile--elsewhere').count())
    pg.click('.tile--elsewhere >> nth=0'); pg.wait_for_timeout(300); pg.click('#btn-series-back'); pg.wait_for_timeout(300); print('retour', pg.locator('.tile--here').count())
    print(errs); b.close()
