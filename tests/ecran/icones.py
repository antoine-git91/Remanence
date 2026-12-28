exec(open(ICI+'/_photo.py').read())
w=[{'id':'w1','universe':'livre','title':'Dune','status':'en_cours','tmdb_id':None,'tmdb_url':None,'poster_url':None,'progress':100,'total':600,'data_json':'{"rating":4,"series":{"name":"Dune","number":1}}','updated_at':'2026-01-01 00:00:00'}]
def handle(route):
    r=route.request; u=r.url.split('https://x.test')[1]; p=u.split('?')[0]
    j=lambda d,s=200:route.fulfill(status=s,body=json.dumps(d),content_type='application/json')
    if p=='/api/works': return j(w)
    if p=='/api/reflections': return j([{'id':'a','work_id':'w1','title':'Dune','content':'Une réflexion','created_at':'2026-12-01 10:00:00','universe':'livre'}])
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':844},device_scale_factor=2); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/')
    pg.wait_for_timeout(500); pg.screenshot(path=SORTIE+'i1.png')
    pg.click('[data-universe=livre]'); pg.wait_for_timeout(400); pg.screenshot(path=SORTIE+'i2.png')
    pg.click('.card'); pg.click('[data-tab=reflexions]'); pg.wait_for_timeout(400); pg.screenshot(path=SORTIE+'i3.png')
    pg.click('#modal-detail [value=cancel]'); pg.click('#btn-open-add'); pg.click('#btn-open-search'); pg.wait_for_timeout(300); pg.screenshot(path=SORTIE+'i4.png')
    print(errs); b.close()
