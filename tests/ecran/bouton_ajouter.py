exec(open(ICI+'/_photo.py').read())
def handle(route):
    u=route.request.url.split('https://x.test')[1]; p=u.split('?')[0]
    if p.startswith('/api/'): return route.fulfill(body='[]',content_type='application/json')
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':844}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/')
    for u in ['film','livre']:
        pg.click(f'[data-universe={u}]')
        for v in ['en_cours','a_voir','termine','journal','stats','en_cours']:
            pg.click(f'[data-view={v}]'); pg.wait_for_timeout(150)
            vis=pg.is_visible('#btn-open-add'); print(u,v,vis); assert vis==(v not in ('journal','stats'))
    print(errs); assert not errs; b.close()
