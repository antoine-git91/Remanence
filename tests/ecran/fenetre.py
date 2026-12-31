# Composant fenêtre : poignée au-dessus, tirage par le contenu, aperçu d'une proposition.
exec(open(ICI+'/_photo.py').read())
reco={'livre':{'items':[{'title':'Solaris','year':'1961','total':320,'genre':'Science-fiction','posterUrl':'','creators':{'author':'Stanislas Lem'},'reason':'Le doute sur le réel.','from':'D\'après ta note.'}],'message':''}}
def handle(route):
    p=route.request.url.split('https://x.test')[1].split('?')[0]
    j=lambda d:route.fulfill(body=json.dumps(d),content_type='application/json')
    if p=='/api/me': return j({'name':'demo'})
    if p=='/api/works': return j([{'id':'1','universe':'livre','title':'Dune','status':'a_voir','progress':0,'total':300,'poster_url':None,'data_json':'{}','updated_at':'2026-01-01 00:00:00'}])
    if p=='/api/settings': return j({'ai_notice':'oui','tour':'oui','recap':'jamais','revisit':'non','portrait_signal':'off','news_seen':'99.0'})
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=RACINE+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); ctx=b.new_context(viewport={'width':360,'height':740},device_scale_factor=2,has_touch=True)
    ctx.add_init_script("localStorage.setItem('reco:demo',%s)" % json.dumps(json.dumps(reco)))
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/'); pg.wait_for_timeout(1800)
    t=lambda:pg.wait_for_timeout(600); ouverte=lambda i:pg.evaluate("i=>document.getElementById(i).open",i)
    pg.click('[data-universe=livre]'); pg.click('[data-view=a_voir]'); t(); pg.click('#btn-reco'); t()
    # La poignée dépasse au-dessus de chaque fenêtre, propositions comprises.
    handle_=lambda i:pg.evaluate("i=>{const d=document.getElementById(i),s=getComputedStyle(d,'::before'),o=getComputedStyle(d).overflow;return [s.content!=='none',s.bottom,o]}",i)
    for i in ('modal-reco','modal-detail','modal-filters'): 
        h=handle_(i); assert h[0] and h[2]=='visible', (i,h)
    pg.screenshot(path=SORTIE+'fenetre_reco.png')
    # Toucher la proposition montre sa fiche ; revenir ramène aux propositions, sans rien ajouter.
    pg.click('.reco__item p >> nth=0'); t(); assert ouverte('modal-preview') and pg.inner_text('#preview-title')=='Solaris' and '320' in pg.inner_text('#preview-facts')
    assert pg.locator('#preview-actions button').all_inner_texts()==['À découvrir','Déjà lu','Me le procurer','Pas intéressé']
    # La boutique s'ouvre par-dessus la fiche, qui reste là.
    pg.click('#preview-actions >> text=Me le procurer'); t(); assert ouverte('modal-shop') and ouverte('modal-preview'); pg.keyboard.press('Escape'); t(); assert ouverte('modal-preview')
    pg.screenshot(path=SORTIE+'fenetre_apercu.png')
    pg.keyboard.press('Escape'); t(); assert not ouverte('modal-preview') and ouverte('modal-reco')
    cdp=ctx.new_cdp_session(pg)
    def tirer(y0,dy):
        touche=lambda type,y:cdp.send('Input.dispatchTouchEvent',{'type':type,'touchPoints':[] if type=='touchEnd' else [{'x':180,'y':y}]})
        touche('touchStart',y0)
        for k in range(1,9): touche('touchMove',y0+dy*k/8); pg.wait_for_timeout(20)
        touche('touchEnd',0); t()
    tirer(400,250); assert not ouverte('modal-reco'), 'tirée par le contenu'
    # Par la poignée extérieure.
    pg.click('#btn-reco'); t(); box=pg.locator('#modal-reco').bounding_box(); x=box['x']+box['width']/2; y=box['y']-10
    pg.mouse.move(x,y); pg.mouse.down(); pg.mouse.move(x,y+300,steps=8); pg.mouse.up(); t(); assert not ouverte('modal-reco'), 'poignée'
    pg.click('#btn-reco'); t(); pg.mouse.click(x,pg.locator('#modal-reco').bounding_box()['y']-10); t(); assert ouverte('modal-reco'), 'toucher la poignée ne ferme pas'
    print(errs); assert not errs
    b.close()
