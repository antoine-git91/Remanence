exec(open(ICI+'/_photo.py').read())
w=[{'id':'w1','universe':'livre','title':'Dune','status':'en_cours','tmdb_id':None,'tmdb_url':None,'poster_url':None,'progress':100,'total':600,'data_json':'{}','updated_at':'2026-01-01 00:00:00'}]
msgs=[{'id':'1','role':'model','content':'Qu’est-ce qui te reste ? '*4},{'id':'2','role':'user','content':'Je trouve que le pouvoir transforme Paul bien trop vite.'},{'id':'3','role':'model','content':'Regarde du côté de la retenue. '*8}]
def handle(route):
    u=route.request.url.split('https://x.test')[1]; p=u.split('?')[0]
    j=lambda d:route.fulfill(body=json.dumps(d),content_type='application/json')
    if p=='/api/works': return j(w)
    if p=='/api/coach': return j(msgs)
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); errs=[]
    for vp,name in [((390,760),'z1'),((390,450),'z3')]:
        pg=b.new_page(viewport={'width':vp[0],'height':vp[1]},device_scale_factor=2); pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/')
        pg.click('[data-universe=livre]'); pg.click('.card'); pg.click('[data-tab=coach]'); pg.wait_for_timeout(500)
        H=lambda s:round(pg.locator(s).bounding_box()['height'])
        inb=pg.locator('#coach-input').bounding_box(); print(vp,'fenêtre',H('#modal-detail'),'chat',H('#coach-messages'),'saisie',H('#coach-input'),'bas saisie',round(inb['y']+inb['height']))
        pg.screenshot(path=f'{SORTIE}{name}.png')
        if name=='z1':
            pg.fill('#coach-input','Une longue pensée sur le livre qui tient sur plusieurs lignes. '*3); print('saisie longue',H('#coach-input'),'chat',H('#coach-messages')); pg.screenshot(path=SORTIE+'z2.png')
            pg.fill('#coach-input','x\n'*30); print('très longue',H('#coach-input'))
    print(errs); b.close()
