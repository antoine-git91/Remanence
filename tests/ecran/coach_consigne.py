exec(open(ICI+'/_base.py').read())
db=[w('1','livre','Dune','en_cours')]; sent=[]
def handle(route):
    r=route.request; u=r.url.split('https://x.test')[1]; p=u.split('?')[0]
    j=lambda d:route.fulfill(body=json.dumps(d),content_type='application/json')
    if p=='/api/works': return j(db)
    if p=='/api/gemini': sent.append(r.post_data_json['systemInstruction']['parts'][0]['text']); return j({'candidates':[{'content':{'parts':[{'text':'Salut'}]}}]})
    if p.startswith('/api/'): return j({'ok':True} if r.method=='POST' else [])
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/')
    pg.click('[data-universe=livre]'); pg.click('.card'); pg.click('[data-tab=coach]'); pg.fill('#coach-input','Salut'); pg.press('#coach-input','Enter'); pg.wait_for_timeout(800); print(sent[0],errs); b.close()
