exec(open(ICI+'/_photo.py').read())
saved=[]; sent=[]
results=[{'title':'Dune','author':'Frank Herbert','publisher':'Pocket','year':'1965','pages':928,'synopsis':'Sur Arrakis, la planète des sables, une famille arrive pour gouverner. '*6,'sourceUrl':'https://books.google.com/x','posterUrl':'','source':'Google Books'},
         {'title':'Dune, le mook','author':'Collectif','pages':0,'synopsis':'','sourceUrl':'https://books.google.com/y','posterUrl':''}]
about={'histoire':'Une famille reçoit une planète de sable.','ton':'Ample.','contexte':'Publié en 1965.','entrer':'','article':False}
def handle(route):
    r=route.request; u=r.url.split('https://x.test')[1]; p=u.split('?')[0]
    j=lambda d:route.fulfill(status=200,body=json.dumps(d),content_type='application/json')
    if p=='/api/works':
        if r.method=='POST': saved.append(json.loads(r.post_data)); return j({'ok':True,'id':'n'})
        return j([])
    if p=='/api/books/search': return j({'results':results})
    if p=='/api/books/cover': return j({'url':''})
    if p=='/api/gemini':
        sent.append(r.post_data)
        said=json.dumps(about) if 'quelqu\\u0027un qui ne' in r.post_data or "quelqu'un qui ne" in r.post_data else json.dumps({'reply':'Ça peut te plaire.','ideas':[{'universe':'livre','title':'Dune','creator':'Frank Herbert','reason':'x'}]})
        return j({'candidates':[{'content':{'parts':[{'text':said}]}}]})
    if p=='/api/settings': return j({'news_seen':'2.8','ai_notice':'oui','tour_seen':'oui'})
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':844},device_scale_factor=2); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/'); pg.wait_for_timeout(600)
    t=lambda: pg.wait_for_timeout(900)
    v=pg.is_visible
    def drag():  # baisser la fenêtre du dessus
        pg.evaluate("document.getElementById('modal-add').dispatchEvent(new CustomEvent('sheet-dismiss',{cancelable:true}))"); t()
    pg.click('[data-universe=livre]'); t()
    pg.click('[data-view=a_voir]'); t(); pg.click('#btn-open-add'); t()
    pg.fill('#search-q','dune'); pg.press('#search-q','Enter'); t()
    pg.locator('#search-results li').first.click(); t()
    # Venu d'un catalogue : rien à modifier, le résumé et l'IA sont là.
    assert not v('#work-more') and v('#add-summary') and v('#btn-add-about') and v('#btn-add-coach') and v('#add-summary .more-text')
    pg.screenshot(path=SORTIE+'af-fiche.png')
    pg.click('#btn-add-about'); t(); assert 'planète de sable' in pg.inner_text('#draft-about')
    pg.screenshot(path=SORTIE+'af-savoir.png')
    pg.keyboard.press('Escape'); t(); assert v('#modal-add') and not v('#modal-about')
    pg.click('#btn-add-coach'); t(); assert 'pour moi' in pg.inner_text('#ai-thread') and not pg.locator('#ai-thread .pcard').count()
    chips=pg.locator('#modal-chat-ai .chips button:visible').all_inner_texts()
    assert 'Dans le même genre' in chips and 'Plus léger' not in chips, chips
    assert 'Arrakis' in sent[-1] and 'Pocket' in sent[-1] and '928 pages' in sent[-1] and 'planète de sable' in sent[-1], sent[-1][:400]
    pg.screenshot(path=SORTIE+'af-coach.png')
    pg.keyboard.press('Escape'); t(); assert v('#modal-add') and not saved
    # Le retour rend la liste telle quelle ; un autre choix revient sur la fiche.
    pg.click('#btn-add-back'); t(); assert v('#modal-search') and pg.locator('#search-results li').count()==2
    pg.keyboard.press('Escape'); t(); print(pg.evaluate("[...document.querySelectorAll('dialog[open]')].map(d=>d.id)")); assert not v('dialog[open]'), 'liste refermée : tout se ferme'
    pg.click('#btn-open-add'); t(); pg.fill('#search-q','dune'); pg.press('#search-q','Enter'); t(); pg.locator('#search-results li').first.click(); t()
    # Fenêtre baissée sans rien saisir : la liste, sans question.
    drag(); assert v('#modal-search') and not v('#modal-abandon') and pg.locator('#search-results li').count()==2
    pg.locator('#search-results li').nth(1).click(); t()
    assert not v('#add-summary') and not v('#work-total')
    pg.click('[data-status-pick=en_cours]'); assert v('#work-total') and not v('#btn-add-coach')
    # Après une saisie, on demande avant d'abandonner.
    drag(); assert v('#modal-abandon'); pg.click('#modal-abandon [value=""]'); t()
    pg.click('#btn-add-back'); t(); pg.keyboard.press('Escape'); t(); assert v('#modal-add'), 'la saisie reste'
    pg.click('#btn-add-back'); t(); pg.locator('#search-results li').first.click(); t()
    pg.click('[data-status-pick=a_voir]'); pg.click('#form-add-work [type=submit]'); t()
    assert saved[-1]['title']=='Dune' and saved[-1]['total']==928 and saved[-1]['about']['histoire'], saved[-1]
    assert not errs, errs
    print('fiche d’ajout : ok')
    b.close()
