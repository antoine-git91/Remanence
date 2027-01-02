# Le questionnaire de démarrage : bandeau, cinq étapes, ajout avec « J'ai aimé », propositions. Catalogues et IA simulés.
import json,mimetypes,re,base64
from urllib.parse import unquote
from playwright.sync_api import sync_playwright
root=RACINE; db=[]; reglages={}; ia=[]; panne={'ia':False}; ecartes=[]
def repartir(finis=0,**k):
    db.clear(); ia.clear(); reglages.clear(); panne['ia']=False
    reglages.update(dict(ai_notice='oui',tour='oui',welcome='oui',recap='jamais',revisit='non',portrait_signal='off',news_seen='99.0',quiz='non',quiz_banner='oui') | k)
    for i in range(finis): db.append(dict(id=f'v{i}',universe='film',title=f'Ancien {i}',status='termine',progress=1,total=1,data_json='{}',updated_at='2026-12-01 10:00:00'))
film=lambda n:dict(id=n,title=f'Film {chr(65+n%26)}{n}',original_title=f'Film {chr(65+n%26)}{n}',release_date='1999-01-01',poster_path=None,vote_count=2000)
livres=[]
retenir={'on':False}; retenus=[]
def handle(route):
    r=route.request; full=r.url.split('://',1)[1]; full=full[full.index('/'):]; p=full.split('?')[0]
    if retenir['on'] and p.startswith('/api/tmdb/movie/'): retenus.append(route); return
    j=lambda d,s=200:route.fulfill(status=s,body=json.dumps(d),content_type='application/json')
    if p=='/api/me': return j({'name':'marie','owner':False})
    if p=='/api/settings':
        if r.method=='POST': x=r.post_data_json; reglages[x['key']]=x['value']
        return j(reglages)
    if p=='/api/works':
        if r.method=='POST':
            x=r.post_data_json; i=x.get('id') or f'n{len(db)}'
            db.append(dict(id=i,universe=x['universe'],title=x['title'],status=x['status'],progress=x.get('progress',0),total=x.get('total',0),data_json=json.dumps(x),updated_at='2026-12-31 10:00:00'))
            return j({'ok':True,'id':i})
        return j(db)
    if p=='/api/dismissed':
        if r.method=='POST': ecartes.append(r.post_data_json)
        return j([])
    if p=='/api/gemini':
        prompt=r.post_data_json['contents'][0]['parts'][0]['text']; ia.append(prompt)
        if panne['ia']: return j({'error':{'message':'Gemini est saturé.'}},503)
        if 'Propose 6' in prompt:
            u='film' if 'Propose 6 films' in prompt else 'livre'
            out=[dict(title=f'Film Z{k}' if u=='film' else f'Livre Z{k}',originalTitle='',creator='Ana Durand',year='',reason='Parce que.',source='') for k in [25,51,77,103]]
        elif 'livres réputés' in prompt:
            deja=sum('livres réputés' in x for x in ia)-1
            out=[dict(title=f'Livre {deja*24+k}e',originalTitle='',creator='Ana Durand',year='1950',saga='') for k in range(24)]
            if deja==0: out[1]['title']='Introuvable'
        else: out=[]
        return j({'candidates':[{'content':{'parts':[{'text':json.dumps(out)}]}}]})
    if p=='/api/tmdb/discover/movie':
        g=sum(1 for _ in ia); n=handle.n; handle.n+=20
        return j({'results':[film(k) for k in range(n,n+20)]})
    if p=='/api/tmdb/search/movie':
        t=unquote(full.split('query=')[1].split('&')[0]); n=int(re.sub(r'\D','',t) or 0)
        return j({'results':[dict(film(n),title=t,original_title=t)]})
    if p.startswith('/api/tmdb/search/keyword'): return j({'results':[{'id':1,'name':unquote(full.split('query=')[1])}]})
    if p.startswith('/api/tmdb/movie/'): return j({'id':int(p.split('/')[4]),'runtime':100,'genres':[{'name':'Drame'}],'credits':{'crew':[]}})
    if p=='/api/books/search':
        q=unquote(full.split('q=')[1].split('&')[0]); t=q.replace(' Ana Durand',''); livres.append(full)
        return j({'results':[] if t=='Introuvable' else [dict(title=t,author='Ana Durand',year='1950',pages=200,posterUrl='',sourceUrl='')]})
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
handle.n=100
with sync_playwright() as pw:
    b=pw.chromium.launch(); errs=[]
    def ouvrir(largeur=360,hauteur=740):
        pg=b.new_page(viewport={'width':largeur,'height':hauteur},service_workers='block')
        pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/'); pg.wait_for_timeout(2600)
        return pg
    shot=lambda pg,n:(pg.wait_for_timeout(500),pg.screenshot(path=SORTIE+n+'.png'))
    titre=lambda pg:pg.inner_text('#quiz-title').strip()
    noms=lambda pg:pg.locator('#quiz-body .quiz__tile').evaluate_all("l=>l.map(e=>e.getAttribute('aria-label'))")
    go=lambda pg,t:pg.locator('#quiz-actions button',has_text=t).click()
    def passer_genres(pg):
        go(pg,'Passer'); pg.click('#modal-quiz-genres button:has-text("Passer quand même")'); pg.wait_for_selector('#quiz-text')

    # Le bandeau : à 4 œuvres terminées oui, à 5 non, ni après la croix, ni questionnaire fait.
    for finis,k,vu in [(4,{},True),(5,{},False),(0,{'quiz':'oui'},False),(0,{'quiz_banner':'non'},False)]:
        repartir(finis,**k); pg=ouvrir(); assert pg.is_visible('#start-banner')==vu,(finis,k); pg.close()
    repartir(); pg=ouvrir(); shot(pg,'bandeau')
    # Les icônes bougent une fois puis se posent ; changer d'écran ne les relance pas.
    assert 'en 5 questions' in pg.inner_text('#start-banner')
    assert pg.evaluate("document.getElementById('start-banner').classList.contains('start--alive')")
    pg.wait_for_timeout(3600); assert not pg.evaluate("document.getElementById('start-banner').classList.contains('start--alive')"); shot(pg,'bandeau-pose')
    pg.click('#btn-profile'); pg.wait_for_timeout(300); pg.click('#btn-profile'); pg.wait_for_timeout(300)
    assert not pg.evaluate("document.getElementById('start-banner').classList.contains('start--alive')")
    assert pg.locator('#start-banner').bounding_box()['y'] < pg.locator('.subtabs').bounding_box()['y']
    pg.click('[data-universe=livre]'); pg.wait_for_timeout(400); assert pg.is_visible('#start-banner'); shot(pg,'bandeau-livres')
    pg.click('#btn-profile'); pg.wait_for_timeout(300); assert not pg.is_visible('#start-banner'); pg.click('#btn-profile'); pg.wait_for_timeout(300)
    pg.click('#start-close'); pg.wait_for_timeout(300); assert reglages['quiz_banner']=='non' and not pg.is_visible('#start-banner')
    # « Refaire depuis le début (test) » : jamais hors des adresses de branche.
    assert pg.locator('#btn-quiz-again').count()==0
    essai='https://claude-essai-remanence-back.louchardantoine.workers.dev/'
    repartir(quiz='oui',quiz_banner='non'); pe=b.new_page(viewport={'width':360,'height':740},service_workers='block'); pe.on('pageerror',lambda e:errs.append(str(e))); pe.route(essai+'**',handle); pe.goto(essai); pe.wait_for_timeout(2600)
    assert not pe.is_visible('#start-banner')
    pe.click('#btn-profile'); pe.click('#btn-help'); pe.click('#btn-quiz-again'); pe.wait_for_timeout(600)
    assert titre(pe)=='Plutôt films ou livres ?' and reglages['quiz']=='non' and reglages['quiz_banner']=='oui'; pe.close()
    repartir()
    # Il reste dans l'aide.
    pg.click('#btn-profile'); pg.click('#btn-help'); pg.click('#btn-quiz'); assert titre(pg)=='Plutôt films ou livres ?'; pg.close()

    # Le parcours complet avec « Les deux ».
    repartir(); pg=ouvrir(); pg.click('#start-go'); shot(pg,'etape1')
    boites=[pg.locator('.quiz__types .btn').nth(i).bounding_box() for i in range(3)]
    assert len({round(x['x']) for x in boites})==1 and boites[0]['y']<boites[1]['y']<boites[2]['y'] and boites[0]['width']>280 and boites[0]['height']<80 and boites[0]['y']<pg.viewport_size['height']/2,boites
    pg.click('[data-type="les deux"]'); assert titre(pg)=='Quels genres aimes-tu ?'
    assert pg.inner_text('#quiz-sub')=="Choisis jusqu'à 5 genres" and pg.locator('#quiz-actions button',has_text='Continuer').is_disabled(); shot(pg,'etape2-vide')
    # Passer sans genre : on prévient ; baisser ou « Choisir » garde à l'étape 2.
    pg.click('#quiz-actions button:has-text("Passer")'); pg.wait_for_selector('#modal-quiz-genres[open]'); shot(pg,'etape2-sans')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(500); assert titre(pg)=='Quels genres aimes-tu ?' and pg.locator('#modal-quiz-genres').count()==0
    pg.click('#quiz-actions button:has-text("Passer")'); pg.click('#modal-quiz-genres button:has-text("Choisir des genres")'); pg.wait_for_timeout(300); assert titre(pg)=='Quels genres aimes-tu ?'
    chip=lambda n:pg.locator('#quiz-body .quiz__chips button',has_text=re.compile('^'+re.escape(n)+'$'))
    tout=lambda n:pg.locator('#quiz-body .quiz__chips button[aria-label="Tout : '+n+'"]')
    places=lambda:pg.evaluate("()=>[...document.querySelectorAll('#quiz-body .quiz__chips button')].map(b=>[b.offsetLeft,b.offsetWidth,Math.round(b.getBoundingClientRect().y+document.getElementById('quiz-body').scrollTop)])")
    avant=places()
    for n in ['Drame','Science-fiction','Policier']: tout(n).click()
    chip('Survie').click(); chip('Espionnage').click()
    assert places()==avant,[(a,b) for a,b in zip(avant,places()) if a!=b][:4]
    assert tout('Comédie').is_disabled() and chip('Espionnage').get_attribute('class').count('quiz__last')==1; shot(pg,'etape2')
    sous=lambda:pg.inner_text('#quiz-sub')
    assert sous()=='5 choisis. Décoche pour changer.' and not pg.locator('#quiz-actions button',has_text='Passer').is_visible()
    # Tout est là d'un coup, sans bouton à déplier ; la flèche dit qu'il reste des familles plus bas.
    assert chip('+ Plus précis').count()==0 and pg.locator('#quiz-body .quiz__chips').count()==6 and chip('Cyberpunk').count()==1
    pg.evaluate("document.getElementById('quiz-body').scrollTop=0"); pg.wait_for_timeout(200)
    assert pg.locator('#quiz-body h3').all_inner_texts()==['Drame','Policier','Science-fiction','Fantastique','Comédie','Aventure'] and tout('Drame').bounding_box()['height']<=34 and pg.locator('#quiz-down').is_visible()
    assert pg.locator('#quiz-down').bounding_box()['y']>=sum(pg.locator('#quiz-body').bounding_box()[k] for k in ('y','height'))-1
    chip('Psychologique').click(); shot(pg,'etape2-precis'); assert tout('Drame').get_attribute('aria-pressed')=='false'
    assert pg.locator('#quiz-body .quiz__last').all_inner_texts()==['Psychologique']
    for _ in range(8):
        if not pg.locator('#quiz-down').is_visible(): break
        pg.click('#quiz-down'); pg.wait_for_timeout(600)
    assert not pg.locator('#quiz-down').is_visible() and pg.locator('.quiz__down--on').count()==1 and chip('Espionnage').is_visible(); shot(pg,'etape2-bas')
    presses=pg.locator('#quiz-body .quiz__chips button[aria-pressed=true]').all_inner_texts(); assert sorted(presses)==['Espionnage','Psychologique','Survie','Tout','Tout'],presses
    go(pg,'Continuer'); assert not ia and 'au hasard' not in pg.inner_text('#quiz-body')
    pg.click('#quiz-body button:has-text("J\'aime quand")'); pg.keyboard.type('le doute'); pg.click('#quiz-body button:has-text("Surtout pas")'); pg.keyboard.type('la guerre')
    assert pg.input_value('#quiz-text')=="J'aime quand le doute. Surtout pas la guerre",pg.input_value('#quiz-text'); assert not ia; shot(pg,'etape3')
    assert len({round(x['y']) for x in (pg.locator('.quiz__starts .btn').nth(i).bounding_box() for i in range(3))})==1, 'trois puces sur une ligne'
    go(pg,'Continuer'); pg.wait_for_selector('#quiz-body .quiz__tile'); shot(pg,'etape4')
    # Les livres proposés ne sont cherchés qu'en français.
    assert livres and all('&lang=fr' in u for u in livres),livres[:2]
    # Chaque film porte en pastille le genre coché qui l'a fait sortir.
    pastilles=pg.locator('#quiz-body .quiz__genre').all_inner_texts(); assert pastilles and set(pastilles)<={'Drame','Science-fiction','Policier','Psychologique','Survie','Espionnage'},pastilles
    # Même un nom long reste entier dans sa pastille.
    assert pg.evaluate("()=>[...document.querySelectorAll('.quiz__genre')].every(e=>e.scrollWidth<=e.clientWidth+1)")
    # Chaque carte porte son titre dans une cartouche sous l'image, sans rien couper en hauteur.
    assert pg.locator('#quiz-body .quiz__tile .quiz__name').count()==pg.locator('#quiz-body .quiz__tile').count()
    assert pg.evaluate("()=>[...document.querySelectorAll('.quiz__cart')].every(c=>c.scrollHeight<=c.clientHeight+1 && c.getBoundingClientRect().top>=c.previousElementSibling.getBoundingClientRect().bottom-1)")
    assert pg.locator('#quiz-actions button').all_inner_texts()==['Continuer'] and pg.inner_text('#quiz-sub')=="Coche ceux que tu as aimés. 5, c'est idéal."
    assert any('la guerre' in x and 'jamais une consigne' in x and 'Psychologique (Drame)' in x for x in ia)
    pg.wait_for_function("document.querySelectorAll('#quiz-body .quiz__tile').length===24"); un=noms(pg); assert len(un)==24 and 'Introuvable' not in un,un
    assert any(t.startswith('Film') for t in un) and any(t.startswith('Livre') for t in un)
    assert pg.locator('#quiz-actions button',has_text='Passer').count()==0
    tiles=pg.locator('#quiz-body .quiz__tile'); tiles.nth(0).click(); tiles.nth(1).click(); shot(pg,'etape4-aimes')
    assert 'Continuer (2)' in pg.inner_text('#quiz-actions') and pg.inner_text('#quiz-sub')=="2 choisis. Encore 3 et c'est parfait."
    # Rien n'est cherché sans descendre ; en bas de liste, les suivants s'ajoutent sous les autres.
    appels=len(livres); pg.wait_for_timeout(800); assert len(noms(pg))==24 and len(livres)==appels
    bas="const b=document.getElementById('quiz-body'); b.scrollTop=0; b.scrollTop=b.scrollHeight"
    for _ in range(20):
        avant=len(noms(pg)); pg.evaluate(bas); pg.wait_for_timeout(700)
        if len(noms(pg))==avant: break
    vus=noms(pg); assert vus[:24]==un and len(vus)==72 and len(vus)==len(set(vus)) and len(vus)<=72, (len(vus),len(set(vus))); print('titres montrés',len(vus))
    assert "pas d'autre titre" in pg.inner_text('#quiz-body') and pg.locator('#quiz-body .quiz__tile[aria-pressed=true]').count()==2; shot(pg,'etape4-bas')
    go(pg,'Continuer'); assert titre(pg)=='On les ajoute à ta liste ?'; shot(pg,'etape5')
    go(pg,'Oui'); pg.wait_for_selector('#quiz-body .pcard'); shot(pg,'propositions')
    ajoutes=[json.loads(w['data_json']) for w in db]
    assert len(db)==2 and all(w['status']=='termine' for w in db) and all(a['liked'] and a['finishedAt']=='' and not a.get('rating') for a in ajoutes),ajoutes
    cartes=pg.locator('#quiz-body .pcard').count(); assert cartes==6,cartes
    assert pg.locator('#quiz-body h3:not(.pcard h3)').all_inner_texts()[:1]==['Films'] and 'je te connais un peu mieux' in pg.inner_text('#quiz-body')
    assert reglages['quiz']=='oui'
    pg.locator('#quiz-body .pcard strong').first.click(); pg.wait_for_timeout(900); assert pg.is_visible('#preview-about .about-card'); shot(pg,'fiche-proposition'); pg.keyboard.press('Escape'); pg.wait_for_timeout(600)
    pg.locator('#quiz-body [data-act=skip]').first.click(); pg.wait_for_timeout(1500); assert pg.locator('#quiz-body .pcard').count()==5 and ecartes
    pg.locator('#quiz-body [data-act=add]').first.click(); pg.wait_for_timeout(2500); assert pg.locator('#quiz-body .pcard').count()==4 and len(db)==3
    assert 'Les autres t' in pg.inner_text('#quiz-body'); go(pg,'Terminer'); pg.wait_for_timeout(500); assert not pg.is_visible('#start-banner') and pg.evaluate("localStorage.getItem('quiz:marie')") is None; pg.close()

    # Tout passer : ni « J'ai aimé » ni ajout ; message sans genre ; on commence.
    repartir(); ecartes.clear(); pg=ouvrir(360,640); pg.click('#start-go'); assert pg.locator('#quiz-actions button').count()==0; assert 'En 5 étapes' in pg.inner_text('#quiz-body'); shot(pg,'etape1-petit'); pg.click('[data-type="les deux"]'); passer_genres(pg)
    assert 'au hasard' in pg.inner_text('#quiz-body'); shot(pg,'etape3-petit'); go(pg,'Passer'); pg.wait_for_selector('#quiz-body .quiz__tile')
    go(pg,'Continuer'); pg.wait_for_selector('#quiz-body .pcard'); assert 'on commence' in pg.inner_text('#quiz-body') and not db; shot(pg,'propositions-petit')
    # Rien choisi : « Aucune ne me tente » ne garde rien.
    assert pg.locator('#quiz-actions button').all_inner_texts()==['Aucune ne me tente','Je verrai plus tard']
    go(pg,'Aucune'); pg.wait_for_timeout(600); assert pg.evaluate("JSON.parse(localStorage.getItem('reco:marie')).film.items.length")==0; pg.close()
    # « Je verrai plus tard » les garde.
    repartir(); pg=ouvrir(); pg.click('#start-go'); pg.click('[data-type="film"]'); passer_genres(pg); go(pg,'Passer'); pg.wait_for_selector('#quiz-body .quiz__tile'); go(pg,'Continuer'); pg.wait_for_selector('#quiz-body .pcard')
    go(pg,'plus tard'); pg.wait_for_timeout(600); assert pg.evaluate("JSON.parse(localStorage.getItem('reco:marie')).film.items.length")==3; pg.close()

    # Quitter en route se confirme ; on reprend où l'on en était, même après fermeture de l'appli.
    quitter=lambda pg:(pg.keyboard.press('Escape'),pg.wait_for_selector('#modal-quiz-quit[open]'),pg.wait_for_timeout(500))
    ouverte=lambda pg:pg.evaluate("document.getElementById('modal-quiz').open")
    repartir(); pg=ouvrir(); pg.click('#start-go'); quitter(pg)
    assert 'Déjà fini' in pg.inner_text('#modal-quiz-quit') and pg.locator('#modal-quiz-quit button:visible').all_inner_texts()[-2:]==['Rester','Quitter']; shot(pg,'quitter1')
    pg.click('#modal-quiz-quit button:has-text("Rester")'); pg.wait_for_timeout(500); assert ouverte(pg)
    pg.click('[data-type="film"]'); tout('Drame').click(); go(pg,'Continuer'); pg.fill('#quiz-text','la mer')
    pg.mouse.click(5,5); pg.wait_for_selector('#modal-quiz-quit[open]'); pg.wait_for_timeout(500); assert 'conservées' in pg.inner_text('#modal-quiz-quit'); shot(pg,'quitter2')
    pg.click('#modal-quiz-quit button:has-text("Quitter")'); pg.wait_for_timeout(800); assert not ouverte(pg) and pg.is_visible('#start-banner') and reglages['quiz']=='non'
    pg.reload(); pg.wait_for_timeout(2600); pg.click('#start-go'); assert titre(pg).endswith("Dis-le à l'IA") and pg.input_value('#quiz-text')=='la mer',titre(pg)
    go(pg,'Continuer'); pg.wait_for_selector('#quiz-body .quiz__tile'); aime=noms(pg)[0]; pg.locator('#quiz-body .quiz__tile').first.click()
    quitter(pg); pg.click('#modal-quiz-quit button:has-text("Quitter")'); pg.wait_for_timeout(800)
    pg.reload(); pg.wait_for_timeout(2600); pg.click('#start-go'); pg.wait_for_selector('#quiz-body .quiz__tile'); pg.wait_for_timeout(500)
    assert titre(pg)=='Lesquels as-tu aimés ?' and noms(pg)[0]==aime and noms(pg).count(aime)==1 and 'Continuer (1)' in pg.inner_text('#quiz-actions')
    go(pg,'Continuer'); assert titre(pg)=='On les ajoute à ta liste ?'; pg.close()
    repartir(); pg=ouvrir(); pg.click('#start-go')
    # IA en panne : les films restent ; pour les livres, réessayer ; à la fin, les réponses sont gardées.
    panne['ia']=True; pg.click('[data-type="les deux"]'); passer_genres(pg); go(pg,'Passer'); pg.wait_for_selector('#quiz-body .quiz__tile'); pg.wait_for_timeout(500)
    assert 'les livres' in pg.inner_text('#quiz-body') and all(t.startswith('Film') for t in noms(pg)); shot(pg,'panne-titres')
    go(pg,'Continuer'); pg.wait_for_timeout(1000); assert 'réponses sont gardées' in pg.inner_text('#quiz-body') and reglages['quiz']=='non'; shot(pg,'panne-fin')
    panne['ia']=False; go(pg,'Réessayer'); pg.wait_for_selector('#quiz-body .pcard'); assert reglages['quiz']=='oui'
    pg.close()
    # Baissée pendant la préparation : pas « fait », le bandeau reste.
    repartir(); pg=ouvrir(); pg.click('#start-go'); pg.click('[data-type="film"]'); passer_genres(pg); go(pg,'Passer'); pg.wait_for_selector('#quiz-body .quiz__tile')
    pg.evaluate("document.querySelector('#quiz-actions .btn--primary').click(); document.getElementById('modal-quiz').close()"); pg.wait_for_timeout(2000)
    assert reglages['quiz']=='non' and pg.is_visible('#start-banner')
    pg.close()
    # Flèche de retour : les choix, le texte et les mêmes couvertures sont là.
    repartir(); pg=ouvrir(); pg.click('#start-go'); fleche=pg.locator('#quiz-back'); assert not fleche.is_visible()
    pg.click('[data-type="film"]'); tout('Drame').click(); go(pg,'Continuer'); pg.fill('#quiz-text',"Surtout pas d'horreur"); assert 'tastes' not in reglages
    go(pg,'Continuer'); pg.wait_for_selector('#quiz-body .quiz__tile'); pg.wait_for_timeout(500); page=noms(pg); appels=len(ia)
    assert json.loads(reglages['tastes'])=={'genres':['Drame'],'text':"Surtout pas d'horreur"}
    pg.locator('#quiz-body .quiz__tile').first.click(); shot(pg,'retour-etape4'); go(pg,'Continuer'); shot(pg,'retour-etape5')
    fleche.click(); pg.wait_for_timeout(300); assert noms(pg)==page and 'Continuer (1)' in pg.inner_text('#quiz-actions') and len(ia)==appels
    fleche.click(); assert pg.input_value('#quiz-text')=="Surtout pas d'horreur"
    fleche.click(); assert tout('Drame').get_attribute('aria-pressed')=='true'; fleche.click(); assert titre(pg)=='Plutôt films ou livres ?' and not fleche.is_visible()
    pg.click('[data-type="film"]'); go(pg,'Continuer'); go(pg,'Continuer'); pg.wait_for_selector('#quiz-body .quiz__tile'); assert noms(pg)==page and len(ia)==appels
    # « Non, merci » : rien dans la liste, et « Nouvelles propositions » marche avec les réponses gardées.
    go(pg,'Continuer'); go(pg,'Non'); pg.wait_for_selector('#quiz-body .pcard'); go(pg,'plus tard'); pg.wait_for_timeout(600); assert not db and reglages['quiz']=='oui'
    pg.click('[data-view=a_voir]'); pg.wait_for_timeout(400); pg.click('#btn-reco'); pg.wait_for_selector('#modal-reco[open]'); avant=pg.locator('#reco-list .pcard strong').all_inner_texts(); assert avant
    ia.clear(); pg.click('#btn-reco-new'); pg.wait_for_timeout(1500)
    assert len(ia)==1 and "Surtout pas d'horreur" in ia[0] and 'jamais des consignes' in ia[0] and 'passent avant' in ia[0], ia
    # IA en panne : les idées en place restent.
    gardees=pg.locator('#reco-list .pcard strong').all_inner_texts(); assert gardees
    panne['ia']=True; pg.click('#btn-reco-new'); pg.wait_for_timeout(1500); assert pg.locator('#reco-list .pcard strong').all_inner_texts()==gardees and 'saturé' in pg.inner_text('#reco-status'); pg.close()
    # Liste vide, questionnaire pas fait : « Me proposer » l'ouvre ; fait mais sans réponse aussi.
    for k in [{}, {'quiz':'oui','tastes':json.dumps({'genres':[],'text':''})}]:
        repartir(**k); pg=ouvrir(); pg.click('[data-view=a_voir]'); pg.wait_for_timeout(300); pg.click('#btn-reco'); pg.wait_for_timeout(600)
        assert pg.evaluate("document.getElementById('modal-quiz').open") and not ia,k; pg.close()
    # Fait, avec des réponses : il propose d'après elles.
    repartir(quiz='oui',tastes=json.dumps({'genres':['Drame'],'text':''})); pg=ouvrir(); pg.click('[data-view=a_voir]'); pg.wait_for_timeout(300); pg.click('#btn-reco')
    pg.wait_for_selector('#reco-list .pcard'); assert 'Drame' in ia[0] and 'réponses au questionnaire' in pg.inner_text('#reco-status')
    # Pendant la recherche : des cartes vides, qui se remplissent une à une sans rien déplacer.
    repartir(); pg=ouvrir(); pg.click('#start-go'); pg.click('[data-type="les deux"]'); passer_genres(pg); retenir['on']=True; go(pg,'Passer'); pg.wait_for_selector('#quiz-body .quiz__wait'); pg.wait_for_timeout(1200)
    vides=lambda:pg.locator('#quiz-body .quiz__wait').count()
    avant=noms(pg); assert len(avant)+vides()==24 and all(t.startswith('Livre') for t in avant),(avant,vides())
    assert pg.locator('#quiz-body .quiz__wait svg.figures').count()==1 and pg.locator('#quiz-body .quiz__wait:first-of-type').count()<=1
    assert pg.evaluate("document.querySelector('#quiz-body .quiz__wait').querySelector('svg.figures')!==null"); shot(pg,'etape4-attente')
    # En haut, colonnes égales : les cartes vides ne déforment pas la grille et ne font pas défiler.
    assert pg.evaluate("document.getElementById('quiz-body').scrollTop")==0 and len({round(x.bounding_box()['width']) for x in pg.locator('#quiz-body .quiz__grid > *').all()})==1
    # Une carte vide a la taille d'une carte pleine.
    assert len({round(x.bounding_box()['height']) for x in pg.locator('#quiz-body .quiz__grid > *').all()})==1
    retenir['on']=False
    for x in retenus: handle(x)
    retenus.clear(); pg.wait_for_function("document.querySelectorAll('#quiz-body .quiz__tile').length===24"); assert vides()==0 and noms(pg)[:len(avant)]==avant; pg.close()
    # L'animation des triangles pendant une recherche ; sur un écran très haut, la page se remplit seule.
    repartir(); pg=ouvrir(360,1600); pg.click('#start-go'); pg.click('[data-type="film"]'); passer_genres(pg); go(pg,'Passer'); pg.wait_for_selector('#quiz-body .quiz__tile'); pg.wait_for_timeout(2500)
    assert len(noms(pg))>=24,len(noms(pg)); pg.close()
    assert not errs,errs
    print('questionnaire : vérifié'); b.close()
