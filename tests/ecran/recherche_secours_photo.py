exec(open(ICI+'/_base.py').read())
import json, struct, zlib
def png():
    def c(t,d): return struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d))
    return b'\x89PNG\r\n\x1a\n'+c(b'IHDR',struct.pack('>IIBBBBB',40,60,8,2,0,0,0))+c(b'IDAT',zlib.compress(b''.join(b'\0'+b'\x80\x40\x20'*40 for _ in range(60))))+c(b'IEND',b'')
open(SORTIE+'c.png','wb').write(png())
sent=[]
def handle(route):
    r=route.request; u=r.url.split('https://x.test')[1]; p=u.split('?')[0]
    j=lambda d,s=200:route.fulfill(status=s,body=json.dumps(d),content_type='application/json')
    if p=='/api/gemini':
        sent.append(sum('inlineData' in x for x in json.loads(r.post_data)['contents'][0]['parts']))
        return j({'candidates':[{'content':{'parts':[{'text':json.dumps({'title':'Je crois que je l\'ai tuée','author':'Andrea Mara','publisher':'Méra','year':'2025','isbn':'978-2-487149-23-6','synopsis':'Résumé','genre':'Thriller'})}]}}]})
    if p=='/api/books/search': return j({'results':[{'title':'Tuée','author':'A','source':'Google Books','sourceUrl':'https://books.google.fr/x'}],'warning':''})
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':844},device_scale_factor=2); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/')
    pg.click('[data-universe=livre]'); pg.click('#btn-open-add'); pg.fill('#search-q','x'); pg.press('#search-q','Enter'); pg.wait_for_timeout(500)
    pg.fill('#search-q','tuee'); pg.click('#btn-search'); pg.wait_for_timeout(700)
    print(pg.inner_text('#search-results'), pg.is_visible('#search-google'))
    pg.locator('.rescue').scroll_into_view_if_needed(); pg.screenshot(path=SORTIE+'cs.png')
    pg.set_input_files('#rescue-front',SORTIE+'c.png'); pg.set_input_files('#rescue-back',SORTIE+'c.png')
    pg.click('#btn-rescue'); pg.wait_for_timeout(800)
    for i in ['work-title','creator-author','work-publisher','work-year','work-isbn','work-synopsis','work-genre']: print(i,pg.input_value('#'+i))
    print(sent, pg.input_value('#work-poster-url')[:30], pg.is_visible('#modal-search'), errs)
    pg.click('#btn-add-back'); pg.press('#search-q','Enter'); pg.wait_for_timeout(500); print('reset', pg.is_disabled('#btn-rescue'), pg.inner_text('label[for=rescue-front]'))
    pg.dispatch_event('#modal-search [value=cancel]','click'); pg.wait_for_timeout(500); pg.dispatch_event('#modal-add .add-head [value=cancel]','click'); pg.wait_for_timeout(600); pg.dispatch_event('#modal-search [value=cancel]','click'); pg.wait_for_timeout(500); pg.click('[data-universe=film]'); pg.click('#btn-open-add'); print('film', pg.is_visible('.rescue'), errs)
    b.close()
