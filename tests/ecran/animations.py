# Animations : le choix entre deux œuvres, la carte ajoutée qui s'en va, la lueur sur ce qui arrive dans la liste.
import json,mimetypes
exec(open(ICI+'/_photo.py').read().split("sent=[]")[0])
TITRE='Le Casse'
films=[dict(id=1,title=TITRE,original_title=TITRE,release_date='2024-06-05',vote_count=300,poster_path=None),
       dict(id=2,title=TITRE,original_title=TITRE,release_date='2026-11-11',vote_count=500,poster_path=None),
       dict(id=3,title=TITRE,original_title=TITRE,release_date='1971-01-01',vote_count=2,poster_path=None)]
db=[]; asked=[]; named={'universe':'film','title':TITRE,'year':'2024'}
def handle(route):
    r=route.request; u=r.url
    p=u.split('https://x.test')[1].split('?')[0]
    j=lambda d:route.fulfill(body=json.dumps(d),content_type='application/json')
    if p=='/api/works':
        if r.method=='POST':
            d=r.post_data_json; new=str(len(db)+1)
            db.append(dict(d,id=new,data_json=json.dumps(d),poster_url='',updated_at='2026-12-01 10:00:00')); return j({'id':new})
        return j(db)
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
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/'); t=lambda ms=1500:pg.wait_for_timeout(ms)
    t(); pg.click('#btn-ai'); t()
    pg.fill('#ai-input','Que vaut Le Casse ?'); pg.click('#form-ai [type=submit]'); t()
    # Choisir : l'autre carte s'en va, la réponse arrive et la carte retenue s'éclaire.
    pg.locator('#ai-thread .pcard:has-text("2026") button:has-text("celui-ci")').click(); t(700)
    assert pg.locator('#ai-thread .pcard').count()==1 and pg.locator('#ai-thread .pcard.glow').count()==1
    assert '2026' in pg.inner_text('#ai-thread .pcard') and pg.inner_text('#ai-ideas-count')=='1'
    pg.screenshot(path=SORTIE+'animation-choix.png'); t()
    # Ajouter : « ✓ Ajouté », puis la carte quitte la discussion et les propositions.
    pg.click('#ai-thread .pcard button:has-text("À découvrir")'); t(300)
    assert 'Ajouté' in pg.inner_text('#ai-thread .pcard'), pg.inner_text('#ai-thread')
    t(2000)
    assert pg.locator('#ai-thread .pcard').count()==0 and not pg.is_visible('#ai-ideas') and len(db)==1
    assert pg.locator('.card.arrive').count()==0
    # La fenêtre fermée : l'œuvre s'éclaire dans la liste.
    pg.keyboard.press('Escape'); t(500)
    assert not pg.is_visible('#modal-chat-ai')
    # Rangée dans « À découvrir » : la lueur attend qu'on y passe.
    assert pg.locator('.card.arrive').count()==0
    pg.click('.subtabs__btn[data-view="a_voir"]'); t(500)
    assert pg.locator('.card[data-ids="1"].arrive').count()==1
    pg.screenshot(path=SORTIE+'animation-liste.png'); t()
    assert pg.locator('.card.arrive').count()==0
    # Depuis la fenêtre « Propositions » : vide, elle se ferme.
    db.clear(); pg.reload(); t(); pg.click('#btn-ai'); t()
    named['year']='2024'; pg.fill('#ai-input','Que vaut Le Casse de 2024 ?'); pg.click('#form-ai [type=submit]'); t()
    pg.click('#ai-ideas'); t(); pg.click('#ideas-list .pcard button:has-text("À découvrir")'); t(2500)
    assert not pg.is_visible('#modal-ideas') and pg.is_visible('#modal-chat-ai') and not pg.is_visible('#ai-ideas')
    assert pg.locator('#ai-thread .pcard').count()==0
    assert not errs, errs
    print('animations : vérifiées'); b.close()
