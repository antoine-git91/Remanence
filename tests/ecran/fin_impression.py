exec(open(ICI+'/_photo.py').read())
w=[]; msgs=[]; gem=[]; notes=[]
def handle(route):
    r=route.request; u=r.url.split('https://x.test')[1]; p=u.split('?')[0]
    j=lambda d,s=200:route.fulfill(status=s,body=json.dumps(d),content_type='application/json')
    if p=='/api/works':
        if r.method=='POST':
            d=json.loads(r.post_data)
            w.append({'id':'n1','universe':d['universe'],'title':d['title'],'status':d['status'],'tmdb_id':None,'tmdb_url':None,'poster_url':None,'progress':0,'total':0,'data_json':json.dumps(d),'updated_at':'2026-01-01 00:00:00'})
            return j({'ok':True,'id':'n1'})
        return j(w)
    if p=='/api/reflections':
        if r.method=='POST': notes.append(json.loads(r.post_data)); return j({'ok':True})
        return j([])
    if p=='/api/coach':
        if r.method=='POST': d=json.loads(r.post_data); msgs.append({'role':d['role'],'content':d['content']}); return j({'ok':True})
        return j(msgs)
    if p=='/api/gemini': gem.append(1); return j({'candidates':[{'content':{'parts':[{'text':'Pourquoi cette idée ?'}]}}]})
    if p=='/api/settings': return j({'news_seen':'2.9','ai_notice':'oui','tour_seen':'oui'})
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':844},device_scale_factor=2); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/'); pg.wait_for_timeout(600)
    wait=lambda: pg.wait_for_timeout(800)
    # Le formulaire est rempli sans passer par la recherche.
    pg.evaluate("async()=>{const m=await import('/features/ajout/form.js'); m.openAddModal({universe:'film',title:'Inception',status:'termine'})}"); wait()
    pg.evaluate("t=>{document.getElementById('work-reflection').value=t}",'Nolan a dû voir Paprika.')
    pg.click('#form-add-work [type=submit]'); wait(); pg.click('#form-add-work [type=submit]'); wait(); wait()
    text=pg.inner_text('#finish-banner')
    assert '« Inception »' in text and 'Ton impression est gardée' in text and 'Discuter de mon impression' in text and "Envie d'en parler" not in text, text
    assert notes
    assert 't’en reste' not in pg.inner_text('body') and 'reste ?' not in pg.inner_text('body')
    pg.screenshot(path=SORTIE+'fi-carte.png')
    pg.click('#finish-talk'); wait(); wait()
    assert msgs[0]=={'role':'user','content':'Débattons de cette impression : « Nolan a dû voir Paprika. »'}, msgs
    assert gem and not errs, errs
    print('fin avec impression : ok')
    b.close()
