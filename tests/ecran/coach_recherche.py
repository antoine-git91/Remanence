# Le coach consulte une source, la cite ; les titres cités se touchent ; la carte range l'œuvre.
exec(open(ICI+'/_photo.py').read())
w=[{'id':'w1','universe':'film','title':'Blade Runner 2049','status':'termine','tmdb_id':None,'tmdb_url':None,'poster_url':None,'progress':160,'total':160,'data_json':'{}','updated_at':'2026-01-01 00:00:00'}]
msgs=[]; calls=[]; asked=[]; added=[]
def handle(route):
    r=route.request; u=r.url.split('https://x.test')[1]; p=u.split('?')[0]
    j=lambda d,s=200:route.fulfill(status=s,body=json.dumps(d),content_type='application/json')
    if p=='/api/works':
        if r.method=='POST': added.append(json.loads(r.post_data)); return j({'ok':True,'id':'n'})
        return j(w)
    if p=='/api/settings': return j({'ai_notice':'oui','tour':'oui','recap':'jamais','revisit':'non','portrait_signal':'off'})
    if p=='/api/coach':
        if r.method=='POST': msgs.append({'id':str(len(msgs)),**json.loads(r.post_data)}); return j({'ok':True})
        return j(msgs)
    if p=='/api/gemini':
        calls.append(r.post_data_json['systemInstruction']['parts'][0]['text'])
        text='[[CHERCHE|oeuvre|Blade Runner 2049|Denis Villeneuve]]' if len(calls)==1 else "À la fin, K meurt sur les marches. Ex Machina pose la même question.\n[[PROPOSITION|film|Ex Machina|Alex Garland|Une intelligence artificielle mise à l'épreuve]]"
        return j({'candidates':[{'content':{'parts':[{'text':text}]},'finishReason':'STOP'}]})
    if p=='/api/wiki': asked.append(u); return j({'found':True,'title':'Blade Runner 2049','url':'https://fr.wikipedia.org/wiki/Blade_Runner_2049','text':'INTRIGUE LUE'})
    if p=='/api/tmdb/search/movie': return j({'results':[{'id':5,'title':'Ex Machina','release_date':'2015-01-01','poster_path':None}]})
    if p.startswith('/api/tmdb/movie/'): return j({'runtime':108,'genres':[],'credits':{'crew':[]},'results':[]})
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':844},device_scale_factor=2); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/'); pg.wait_for_timeout(1800)
    pg.click('[data-view=termine]'); pg.click('.card'); pg.click('[data-tab=coach]'); pg.wait_for_timeout(500)
    pg.fill('#coach-input','Je ne me souviens plus de la fin'); pg.click('#form-coach button[type=submit]'); pg.wait_for_timeout(1500)
    assert len(calls)==2 and 'INTRIGUE LUE' in calls[1] and 'intro=0' in asked[0], 'œuvre terminée : article entier'
    shown=pg.inner_text('#coach-messages'); assert 'CHERCHE' not in shown and 'SOURCE' not in shown and 'Consulté : Wikipédia' in shown
    assert pg.locator('.msg__source a').get_attribute('href').startswith('https://fr.wikipedia.org/')
    pg.screenshot(path=SORTIE+'recherche_discussion.png')
    assert pg.locator('.msg--model .ref').all_inner_texts()==['Ex Machina']
    pg.click('.ref'); pg.wait_for_timeout(700); pg.screenshot(path=SORTIE+'recherche_carte.png')
    assert pg.inner_text('#ideas-title')=='Cité dans la discussion' and pg.locator('#ideas-list .pcard').count()==1
    for label in ('À découvrir','En cours','Déjà vu'): assert pg.locator('#ideas-list button',has_text=label).count()==1, label
    pg.click('#ideas-list >> text=En cours'); pg.wait_for_timeout(900)
    assert added[-1]['title']=='Ex Machina' and added[-1]['status']=='en_cours'
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    pg.click('.ref'); pg.wait_for_timeout(500); pg.click('#ideas-list >> text=Déjà vu'); pg.wait_for_timeout(900)
    assert pg.input_value('#work-status')=='termine' and pg.input_value('#work-title')=='Ex Machina'
    pg.screenshot(path=SORTIE+'recherche_deja_vu.png')
    assert not errs, errs
    print('recherche du coach : vérifiée'); b.close()
