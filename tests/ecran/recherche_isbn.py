exec(open(ICI+'/_base.py').read())
db=[]
def handle(route):
    r=route.request; u=r.url.split('https://x.test')[1]; p=u.split('?')[0]
    j=lambda d,s=200:route.fulfill(status=s,body=json.dumps(d),content_type='application/json')
    if p=='/api/books/isbn': return j({'error':"Édition inconnue d'Open Library et de la BnF"},404)
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':760}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/')
    pg.click('[data-universe=livre]'); pg.click('#btn-open-add'); pg.click('#search-more summary'); pg.fill('#search-isbn','978-2-487149-23-6'); pg.click('#btn-search'); pg.wait_for_timeout(600); print(pg.inner_text('#search-notice'),'|',pg.input_value('#work-isbn'),errs); b.close()
