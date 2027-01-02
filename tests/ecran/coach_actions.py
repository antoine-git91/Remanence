exec(open(ICI+'/_photo.py').read())
w=[{'id':'w1','universe':'livre','title':'Dune','status':'en_cours','tmdb_id':None,'tmdb_url':None,'poster_url':None,'progress':100,'total':600,'data_json':'{}','updated_at':'2026-01-01 00:00:00'}]
msgs=[{'role':'user','content':'Je trouve que le pouvoir transforme Paul bien trop vite à mon goût.'},{'role':'model','content':'Regarde du côté de la retenue.\n[[PROPOSITION|livre|Les Dépossédés|Ursula Le Guin]]\n[[PROPOSITION|livre|Livre inventé|X]]\n[[PROPOSITION|livre|La Main gauche|Ursula Le Guin]]'}]
notes=[]; added=[]
def handle(route):
    r=route.request; u=r.url.split('https://x.test')[1]; p=u.split('?')[0]
    j=lambda d,s=200:route.fulfill(status=s,body=json.dumps(d),content_type='application/json')
    if p=='/api/works':
        if r.method=='POST': added.append(json.loads(r.post_data)); return j({'ok':True,'id':'n'})
        return j(w)
    if p=='/api/coach': return j(msgs)
    if p=='/api/reflections':
        if r.method=='POST': notes.append(json.loads(r.post_data)); return j({'ok':True})
        return j([{'id':str(i),'work_id':'w1','content':n['content'],'created_at':'2026-12-27 10:00:00'} for i,n in enumerate(notes)])
    if p=='/api/books/search':
        titre='Les Dépossédés' if 'D%C3%A9poss' in u else 'La Main gauche' if 'Main' in u else ''
        return j({'results':[{'title':titre,'author':'Ursula Le Guin','sourceUrl':'https://s','posterUrl':''}] if titre else []})
    if p=='/api/books/cover': return j({'url':''})
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':844},device_scale_factor=2); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/')
    pg.click('[data-universe=livre]'); pg.click('.card'); pg.click('#btn-open-coach'); pg.wait_for_timeout(500)
    print(pg.inner_text('#coach-messages'))
    pg.screenshot(path=SORTIE+'ca.png')
    pg.click('text=Garder dans mes impressions'); pg.wait_for_timeout(400)
    assert pg.inner_text('#coach-ideas-count')=='3' and not pg.locator('#coach-messages >> text=À découvrir').count()
    c=pg.locator('#coach-ideas .coach-ideas__up').bounding_box(); l=pg.locator('#coach-ideas').bounding_box(); assert l['x']+l['width']-(c['x']+c['width'])<20, ('chevron au bout',c,l)
    pg.screenshot(path=SORTIE+'coach-ligne.png'); pg.click('#coach-ideas'); pg.wait_for_timeout(700)
    assert pg.locator('#ideas-list .pcard__num').all_inner_texts()==['1','2','3']
    # Même fiche depuis les propositions du coach, avec ses trois rangements.
    pg.locator('#ideas-list .pcard strong').first.click(); pg.wait_for_timeout(900); assert pg.is_visible('#preview-about .about-card') and pg.locator('#preview-actions button span').all_inner_texts()[:3]==['À découvrir','En cours','Déjà lu'], pg.locator('#preview-actions').inner_text()
    pg.screenshot(path=SORTIE+'coach-fiche.png'); pg.keyboard.press('Escape'); pg.wait_for_timeout(700)
    pg.screenshot(path=SORTIE+'coach-feuille.png')
    card=lambda title:pg.locator('#ideas-list .pcard',has_text=title)
    card('Les Dépossédés').locator('text=À découvrir').click(); pg.wait_for_timeout(300)
    # Le bouton dit où elle est rangée, puis la carte s'en va et le compte baisse.
    assert 'Dans « À découvrir »' in card('Les Dépossédés').inner_text()
    pg.wait_for_timeout(1500)
    assert not card('Les Dépossédés').count() and pg.inner_text('#coach-ideas-count')=='2'
    card('Livre inventé').locator('text=À découvrir').click(); pg.wait_for_timeout(700)
    assert [a['title'] for a in added]==['Les Dépossédés'], 'un titre inventé ne passe pas'
    assert card('Livre inventé').count()==1
    # Commencer depuis le coach donne le même encouragement qu'ailleurs.
    assert not pg.locator('.cheer').count()
    card('La Main gauche').get_by_role('button',name='En cours').click(); pg.wait_for_selector('.cheer'); assert added[-1]['status']=='en_cours'
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    assert pg.is_visible('#modal-detail')
    print(notes, [(a['title'],a['status'],a.get('why')) for a in added]); print(pg.inner_text('#coach-messages'), errs)
    b.close()
