# Bouton « IA » : le titre cité est vérifié au catalogue. Homonymes : « Tu parles duquel ? » ; œuvre récente : sa fiche est donnée à l'IA.
import json,mimetypes
exec(open(ICI+'/_photo.py').read().split("sent=[]")[0])
TITRE='Le Casse'
films=[dict(id=1,title=TITRE,original_title=TITRE,release_date='2024-06-05',vote_count=300,poster_path=None),
       dict(id=2,title=TITRE,original_title=TITRE,release_date='2026-11-11',vote_count=500,poster_path=None),
       dict(id=3,title=TITRE,original_title=TITRE,release_date='1971-01-01',vote_count=2,poster_path=None)]
asked=[]; named={'universe':'film','title':TITRE,'year':'2024'}
def handle(route):
    r=route.request; u=r.url
    p=u.split('https://x.test')[1].split('?')[0]
    j=lambda d:route.fulfill(body=json.dumps(d),content_type='application/json')
    if p=='/api/works': return j([])
    if p=='/api/settings': return j({'ai_notice':'oui','tour':'oui','recap':'jamais','revisit':'non','portrait_signal':'off'})
    if p=='/api/gemini':
        asked.append(r.post_data_json)
        fiche='UVRE DONT IL PARLE' in json.dumps(r.post_data_json,ensure_ascii=False)
        data={'reply':'Réponse sur la bonne œuvre.' if fiche else 'Réponse de mémoire.','discuss':'','named':named,'ideas':[]}
        return j({'candidates':[{'content':{'parts':[{'text':json.dumps(data)}]}}]})
    if p=='/api/tmdb/search/movie': return j({'results':films})
    if p.startswith('/api/tmdb/movie/'): return j({'runtime':121,'genres':[],'credits':{'crew':[{'job':'Director','name':'Réalisatrice Test'}]},'overview':'Des braqueurs en direct.'})
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=RACINE+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':844},service_workers='block'); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/'); t=lambda:pg.wait_for_timeout(1500)
    t(); pg.click('#btn-ai'); t()
    envoyer=lambda texte:(pg.fill('#ai-input',texte), pg.click('#form-ai [type=submit]'), t())
    fil=lambda:pg.inner_text('#ai-thread')
    # Deux films sérieux du même titre (le troisième, confidentiel, est ignoré) : on demande lequel.
    envoyer('Que vaut Le Casse ?')
    assert 'Tu parles duquel' in fil() and 'Réponse de mémoire' not in fil() and pg.locator('#ai-thread .pcard').count()==2, fil()
    pg.screenshot(path=SORTIE+'titre-lequel.png')
    pg.locator('#ai-thread .pcard:has-text("2026") button:has-text("celui-ci")').click(); t()
    assert 'Réponse sur la bonne' in fil() and 'Tu parles duquel' not in fil() and pg.locator('#ai-thread .pcard').count()==1, fil()
    assert '2026' in json.dumps(asked[-1]['systemInstruction']) and asked[-1]['contents'][-1]['parts'][0]['text']=='Que vaut Le Casse ?'
    # La ligne « Propositions » garde les œuvres hors liste ; sa fenêtre les montre.
    assert pg.is_visible('#ai-ideas') and pg.inner_text('#ai-ideas-count')=='1'
    pg.click('#ai-ideas'); t(); assert pg.inner_text('#ideas-title')=='Propositions (1)' and pg.locator('#ideas-list .pcard').count()==1
    pg.screenshot(path=SORTIE+'titre-propositions.png'); pg.keyboard.press('Escape'); t()
    assert not pg.is_visible('#modal-ideas') and pg.is_visible('#modal-chat-ai')
    # La suite parle du même film : on ne redemande pas.
    named['year']='2026'; n=len(asked); envoyer('Et les acteurs ?')
    assert len(asked)==n+1 and 'Tu parles duquel' not in fil()
    # Une année dans le message tranche.
    pg.click('#btn-ai-clear'); t(); assert not pg.is_visible('#ai-ideas'); named['year']=''; envoyer('Que vaut Le Casse de 2026 ?')
    assert 'Tu parles duquel' not in fil() and 'Réponse sur la bonne' in fil(), fil()
    # Un seul film, récent : l'IA reçoit sa fiche avant de répondre.
    pg.click('#btn-ai-clear'); t(); del films[0]; named['year']='2024'; n=len(asked); envoyer('Que vaut Le Casse ?')
    assert len(asked)==n+2 and 'Réponse sur la bonne' in fil(), fil()
    # Un seul film, ancien et connu de l'IA : une seule demande.
    pg.click('#btn-ai-clear'); t(); films[:]=[dict(id=4,title=TITRE,original_title=TITRE,release_date='1999-01-01',vote_count=900,poster_path=None)]
    named['year']='1999'; n=len(asked); envoyer('Que vaut Le Casse ?')
    assert len(asked)==n+1 and 'Réponse de mémoire' in fil()
    assert not errs, errs
    print('titre cité : vérifié'); b.close()
