exec(open(ICI+'/_base.py').read())
db=[w('1','livre','Dune','termine',{'rating':4})]; prompts=[]
def handle(route):
    r=route.request; u=r.url.split('https://x.test')[1]; p=u.split('?')[0]
    j=lambda d:route.fulfill(body=json.dumps(d),content_type='application/json')
    if p=='/api/works':
        if r.method=='POST':
            x=r.post_data_json; i=x.get('id') or str(len(db)+1); db[:]=[d for d in db if d['id']!=i]+[dict(w(i,x['universe'],x['title'],x['status']),data_json=json.dumps(x))]; return j({'ok':True,'id':i})
        return j(db)
    if p=='/api/reflections': return j([{'id':'n','work_id':'1','universe':'livre','title':'Dune','content':'Le pouvoir corrompt même les prophètes','created_at':'2026-12-01 10:00:00'}])
    if p=='/api/gemini':
        prompts.append(r.post_data); ideas=[{'title':'Ubik','creator':'Philip K. Dick','reason':'Interroge aussi le réel.','source':'Dune','quote':'le pouvoir corrompt'},{'title':'Fondation','creator':'Isaac Asimov','reason':'Histoire longue.','source':'Dune','quote':'phrase jamais écrite'},{'title':'Solaris','creator':'Stanislas Lem','reason':'','source':'Inconnu'}]
        return j({'candidates':[{'content':{'parts':[{'text':json.dumps(ideas)}]}}]})
    if p=='/api/books/search':
        for t,a in [('Ubik','Philip K. Dick'),('Fondation','Isaac Asimov'),('Solaris','Stanislas Lem')]:
            if t in u: return j({'results':[{'title':t,'author':a}]})
        return j({'results':[{'title':'Germinal','author':'Zola'}]})
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':760}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/')
    t=lambda:pg.wait_for_timeout(600); v=pg.is_visible
    pg.click('[data-universe=livre]'); pg.click('[data-view=en_cours]'); t(); pg.click('text=Rechercher un livre'); t(); print('recherche directe',v('#modal-search'),pg.inner_text('#search-title')); pg.dispatch_event('#modal-search [value=cancel]','click'); t(); print('fermée: plus de fenêtre',not v('dialog[open]'))
    pg.click('text=Rechercher un livre'); t(); pg.fill('#search-q','Germinal'); pg.click('#btn-search'); t(); pg.click('#search-results li'); t(); print('choix → fiche',v('#modal-add'),pg.input_value('#work-title')); pg.dispatch_event('#modal-add .add-head [value=cancel]','click'); pg.wait_for_timeout(600); pg.dispatch_event('#modal-search [value=cancel]','click'); t()
    pg.click('#btn-open-add'); t(); pg.keyboard.press('Escape'); t(); print('depuis ajout: tout est fermé',not v('dialog[open]'))
    pg.click('[data-view=a_voir]'); pg.click('#btn-reco'); pg.wait_for_selector('.reco__item'); print(pg.inner_text('#reco-status'))
    for x in pg.locator('.reco__item p').all_inner_texts(): print(' ',x)
    pg.screenshot(path=SORTIE+'reco.png')
    pg.click('.reco__item >> text=+ À découvrir >> nth=0'); t(); pg.keyboard.press('Escape'); t(); pg.click('.card:not(.reco__item)'); t(); print(pg.inner_text('#detail-sheet').split('\n')[-6:]); pg.click('#btn-edit-work'); pg.click('#form-add-work button[type=submit]'); pg.wait_for_timeout(900); print('après modif',json.loads(db[-1]['data_json']).get('why'),errs); b.close()
