# Photo dans la fenêtre IA : couverture lue, retrouvée au catalogue, « est-il pour moi ? », ajout ; cartes en ligne.
exec(open(ICI+'/_photo.py').read())
saved=[]; asked=[]; read={'universe':'livre','title':'Dune','creator':'Frank Herbert','year':''}
img='data:image/svg+xml,'
dune={'title':'Dune','author':'Frank Herbert','publisher':'Pocket','year':'1965','pages':928,'synopsis':'Arrakis.','sourceUrl':'https://books.google.com/x','posterUrl':'','source':'Google Books','genre':'SF','isbn':'9782266320481'}
results=[dune]
def handle(route):
    r=route.request; u=r.url.split('https://x.test')[1]; p=u.split('?')[0]
    j=lambda d:route.fulfill(status=200,body=json.dumps(d),content_type='application/json')
    if p=='/api/works':
        if r.method=='POST': saved.append(json.loads(r.post_data)); return j({'ok':True,'id':'n'})
        return j([])
    if p=='/api/books/search': return j({'results':results})
    if p=='/api/books/cover': return j({'url':''})
    if p=='/api/gemini':
        if 'inlineData' in r.post_data: said=json.dumps(read)
        else:
            asked.append(r.post_data); said=json.dumps({'reply':'(réponse simulée) Un grand récit de désert, à tenter si tu aimes les mondes construits.','ideas':[]})
        return j({'candidates':[{'content':{'parts':[{'text':said}]}}]})
    if p=='/api/settings': return j({'news_seen':'2.8','ai_notice':'oui','tour_seen':'oui'})
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':844},device_scale_factor=2); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/'); pg.wait_for_timeout(600)
    t=lambda: pg.wait_for_timeout(900)
    pg.click('[data-universe=livre]'); t()
    # Les résultats de recherche : la carte en ligne.
    pg.click('[data-view=a_voir]'); t(); pg.click('#btn-open-add'); t(); pg.fill('#search-q','dune'); pg.press('#search-q','Enter'); t()
    assert pg.locator('#search-results li.pcard.book-result').count()==1
    pg.screenshot(path=SORTIE+'ph-recherche.png')
    pg.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close())"); t()
    pg.click('#btn-ai'); t()
    # La saisie de l'IA grandit avec le texte, comme celle du coach.
    h=lambda: pg.locator('#ai-input').bounding_box()['height']; one=h(); pg.fill('#ai-input','un\ndeux\ntrois'); assert h()>one; pg.fill('#ai-input',''); assert h()==one
    # L'appareil photo ou la galerie, au choix : les deux mènent à la fenêtre IA.
    source=['#btn-photo-camera']
    def photo():
        pg.click('#btn-ai-photo'); assert pg.locator('#btn-photo-camera').is_visible() and pg.locator('#btn-photo-upload').is_visible()
        with pg.expect_file_chooser() as choix: pg.click(source[0])
        choix.value.set_files(SORTIE+'c.png'); pg.wait_for_timeout(1600)
        assert not pg.locator('#modal-photo').is_visible()
    photo()
    assert pg.locator('#ai-thread .msg__photo').count()==1 and 'est pour moi' in pg.inner_text('#ai-thread')
    assert pg.locator('#ai-thread .pcard').count()==1 and 'Arrakis' in asked[-1]
    pg.screenshot(path=SORTIE+'ph-trouve.png')
    pg.click('#ai-thread .pcard .btn--go'); t()
    assert saved[0]['title']=='Dune' and saved[0]['status']=='a_voir' and 'Pocket' in json.dumps(saved[0]), saved
    # Doute sur le livre : on demande lequel, puis on répond.
    pg.click('#btn-ai-clear'); t(); source[0]='#btn-photo-upload'; results[:]=[{**dune,'title':'Dune, tome 2','author':'Autre'},{**dune,'title':'Dune, le mook','author':'Collectif'}]
    photo(); assert 'C\u2019est lequel' in pg.inner_text('#ai-thread') or "C'est lequel" in pg.inner_text('#ai-thread')
    pg.screenshot(path=SORTIE+'ph-lequel.png'); assert not pg.locator('#modal-chat-ai .chips [data-refine]:visible, #modal-chat-ai .chips [data-about]:visible').count()
    pg.locator('#ai-thread .pcard button:has-text("celui-ci")').first.click(); t(); assert 'est pour moi' in pg.inner_text('#ai-thread')
    # Titre illisible.
    pg.click('#btn-ai-clear'); t(); read['title']=''; photo(); assert 'reprends la photo' in pg.inner_text('#ai-thread')
    print('erreurs:',errs); assert not errs
    b.close()
print('ok')
