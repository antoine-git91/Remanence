exec(open(ICI+'/_photo.py').read())
base={'tmdb_id':None,'tmdb_url':None,'poster_url':None,'progress':0,'total':300,'updated_at':'2026-01-01 00:00:00'}
works=[{**base,'id':'a','universe':'livre','title':'Dune','status':'a_voir','data_json':json.dumps({'creators':{'author':'Frank Herbert'},'year':'1965','genre':'Science-fiction','synopsis':'Sur Arrakis, la planète des sables, une famille arrive pour gouverner.'})},
       {**base,'id':'b','universe':'livre','title':'Emma','status':'en_cours','progress':50,'data_json':'{}'},
       {**base,'id':'c','universe':'livre','title':'Nana','status':'termine','data_json':'{}'}]
answer={'histoire':'Une famille noble reçoit en gouvernement une planète de sable, la seule à produire une substance très convoitée.','ton':'Ample et politique, plutôt pour adultes et grands adolescents.','contexte':'Frank Herbert le publie en 1965 ; il a marqué la science-fiction.','entrer':'Les premiers chapitres posent beaucoup de noms : avance sans tout retenir.','article':True}
sent=[]; kept=[]; fail=[True]
def handle(route):
    r=route.request; u=r.url.split('https://x.test')[1]; p=u.split('?')[0]
    j=lambda d,s=200:route.fulfill(status=s,body=json.dumps(d),content_type='application/json')
    if p=='/api/works': return j(works)
    if p=='/api/wiki': return j({'found':True,'title':'Dune','url':'https://fr.wikipedia.org/wiki/Dune','text':'Dune est un roman.'})
    if p=='/api/gemini':
        sent.append(r.post_data)
        if fail[0]: fail[0]=False; return j({'error':'Le service est saturé'},503)
        return j({'candidates':[{'content':{'parts':[{'text':json.dumps(answer)}]}}]})
    if p=='/api/works/about': kept.append(json.loads(r.post_data)); return j({'ok':True})
    if p=='/api/settings': return j({'news_seen':'2.6','ai_notice':'oui','tour_seen':'oui'})
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':844},device_scale_factor=2); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/'); pg.wait_for_timeout(600)
    wait=lambda: pg.wait_for_timeout(700)
    chips=lambda: pg.locator('[data-panel=coach] .chips button:visible').all_inner_texts()
    def open_work(view,title):
        pg.click(f'[data-view={view}]'); wait(); pg.click(f'.card:has-text("{title}")'); wait()
    def close(): pg.keyboard.press('Escape'); wait()
    pg.click('[data-universe=livre]'); wait()
    open_work('a_voir','Dune')
    assert pg.is_visible('#btn-about') and pg.inner_text('#coach-why')=='Une question avant de te lancer ?'
    pg.screenshot(path=SORTIE+'as-fiche.png')
    pg.click('#btn-about'); wait()
    assert 'saturé' in pg.inner_text('#about') and not kept
    pg.click('#about button'); wait()
    text=pg.inner_text('#about'); assert 'De quoi ça parle' in text and 'Pour bien entrer dedans' in text and 'Wikipédia' in text, text
    pg.screenshot(path=SORTIE+'as-ecran.png')
    assert len(kept)==1 and kept[0]['id']=='a' and kept[0]['about']['url'].startswith('https://fr.wikipedia.org')
    assert 'Dune' in sent[-1] and 'Emma' not in sent[-1] and 'Nana' not in sent[-1]
    pg.click('#btn-detail-back'); wait(); pg.click('#btn-about'); wait()
    assert len(sent)==2, 'le texte gardé ne se redemande pas'
    pg.click('#btn-detail-back'); wait(); pg.click('#btn-open-coach'); wait()
    assert 'Donne-moi envie' in chips() and 'C’est pour moi ?' in chips() and 'Je bloque' not in chips() and 'Débattre de mes impressions' not in chips(), chips()
    assert 'je ne te raconte pas la suite' in pg.inner_text('#coach-messages')
    pg.screenshot(path=SORTIE+'as-coach.png')
    close(); close()
    open_work('en_cours','Emma')
    assert not pg.is_visible('#btn-about') and pg.inner_text('#coach-why')=='Besoin d’en parler ?'
    pg.screenshot(path=SORTIE+'as-encours.png')
    pg.click('#btn-open-coach'); wait()
    assert 'Je bloque' in chips() and 'C’est pour moi ?' not in chips() and chips().count('Donne-moi envie')==1, chips()
    assert 'là où tu en es' in pg.inner_text('#coach-messages')
    close(); close()
    open_work('termine','Nana')
    assert pg.inner_text('#coach-why')=='Débattre de l’œuvre'
    pg.click('#btn-open-coach'); wait()
    assert 'Donne-moi envie' not in chips() and not pg.locator('#coach-messages .ai__note').count(), chips()
    assert not errs, errs
    print('à savoir : ok')
    b.close()
