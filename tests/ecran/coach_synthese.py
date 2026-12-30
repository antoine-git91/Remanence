exec(open(ICI+'/_photo.py').read())
w=[{'id':'w1','universe':'livre','title':'Dune','status':'en_cours','tmdb_id':None,'tmdb_url':None,'poster_url':None,'progress':100,'total':600,'data_json':'{}','updated_at':'2026-01-01 00:00:00'}]
msgs=[{'id':'1','role':'user','content':'Paul me fait peur, peut-être parce qu’il sait ce qu’il va devenir.'},{'id':'2','role':'model','content':'Et si savoir n’était pas vouloir ? On continue ou on synthétise ?\n[[PAUSE]]'}]
notes=[]; log=[]; gem=[]; fail=[True]
def handle(route):
    r=route.request; u=r.url.split('https://x.test')[1]; p=u.split('?')[0]
    j=lambda d,code=200:route.fulfill(status=code,body=json.dumps(d),content_type='application/json')
    if p=='/api/works': return j(w)
    if p=='/api/coach':
        if r.method=='DELETE': log.append('DELETE '+u); msgs.clear(); return j({'ok':True})
        return j(msgs)
    if p=='/api/gemini':
        gem.append(json.loads(r.post_data)); return j({'candidates':[{'finishReason':'STOP','content':{'parts':[{'text':'Tu dis que Paul te fait peur, peut-être parce qu’il sait ce qu’il va devenir.\n\nLe coach a demandé si savoir était vouloir. La question reste ouverte.'}]}}]})
    if p=='/api/reflections':
        if r.method=='POST':
            if fail.pop() if fail else False: return j({'error':'Base indisponible'},500)
            log.append('POST'); notes.append({'id':'n','work_id':'w1','content':json.loads(r.post_data)['content'],'created_at':'2026-12-28 00:00:00'}); return j({'ok':True})
        return j(notes)
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':760},device_scale_factor=2); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/')
    pg.click('[data-universe=livre]'); pg.click('.card'); pg.click('#btn-open-coach'); pg.wait_for_timeout(500)
    pg.click('.msg__action:has-text("Continuer")'); print('continuer', pg.locator('.msg__action:has-text("Synthétiser")').count())
    pg.click('#btn-synthesize'); pg.wait_for_selector('.synthesis'); pg.screenshot(path=SORTIE+'syn.png')
    print(json.loads(gem[0]['contents'][0]['parts'][0]['text']))
    pg.click('.synthesis >> text=Annuler'); print('annulé', pg.locator('.synthesis').count(), log)
    pg.click('#btn-synthesize'); pg.wait_for_selector('.synthesis')
    pg.click('text=Enregistrer et terminer'); pg.wait_for_timeout(500); print('échec', log, pg.locator('.synthesis').count())
    pg.click('text=Enregistrer et terminer'); pg.wait_for_timeout(700); print('ok', log, repr(pg.inner_text('#coach-messages')))
    pg.click('#btn-detail-back'); pg.click('#btn-open-notes'); pg.wait_for_timeout(300); print(pg.inner_text('.note__text'))
    pg.click('#btn-detail-back'); pg.click('#btn-open-coach'); pg.wait_for_timeout(300); print('vide: bouton caché', not pg.is_visible('#btn-synthesize'), len(gem), errs)
    b.close()
