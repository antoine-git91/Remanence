import json,mimetypes
from playwright.sync_api import sync_playwright
root=RACINE
def handle(route):
    p=route.request.url.split('https://x.test')[1].split('?')[0]
    if p.startswith('/api/'): return route.fulfill(body='[]',content_type='application/json')
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':760}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/')
    for u in ['film','livre','film']:
        pg.click(f'[data-universe={u}]'); pg.click('#btn-open-add'); pg.click('#btn-add-manual'); pg.click('#work-more summary')
        print(u,pg.inner_text('#modal-add-title'),[t for t in pg.locator('#modal-add label:visible').all_inner_texts()])
        pg.dispatch_event('#modal-add button[value=cancel]','click')
    print(errs); b.close()
