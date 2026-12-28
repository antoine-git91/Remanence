exec(open(ICI+'/_photo.py').read())
def handle(route):
    r=route.request; u=r.url.split('https://x.test')[1]; p=u.split('?')[0]
    j=lambda d,s=200:route.fulfill(status=s,body=json.dumps(d),content_type='application/json')
    if p=='/api/books/cover': return j({'url':'/c.png','exact':False,'googleUrl':'https://g.test/i'})
    if p=='/c.png': return route.fulfill(path=SORTIE+'c.png',content_type='image/png')
    if p=='/api/books/search': return j({'results':[{'title':'Tuée','author':'A','source':'BnF'}]})
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); cx=b.new_context(viewport={'width':390,'height':844},permissions=['clipboard-read','clipboard-write']); pg=cx.new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/')
    pg.click('[data-universe=livre]'); pg.click('#btn-open-add')
    pg.fill('#search-q','tuee'); pg.click('#btn-search'); pg.wait_for_timeout(500); pg.click('#search-results li'); pg.wait_for_timeout(600)
    print(pg.input_value('#work-poster-url'), pg.inner_text('#cover-note'), errs)
    pg.evaluate("""async()=>{const c=document.createElement('canvas');c.width=40;c.height=60;c.getContext('2d').fillRect(0,0,20,30);
      const blob=await new Promise(r=>c.toBlob(r));await navigator.clipboard.write([new ClipboardItem({'image/png':blob})])}""")
    pg.click('#work-more summary'); pg.click('#btn-paste-cover'); pg.wait_for_timeout(500)
    print('collé', pg.input_value('#work-poster-url')[:23], 'note visible', pg.is_visible('#cover-note'), errs)
    b.close()
