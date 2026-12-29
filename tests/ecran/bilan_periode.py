# La popup de bilan : félicitations, synthèse, cadeau, puis le bilan suivant.
import json,mimetypes,datetime
from playwright.sync_api import sync_playwright
root=RACINE
jour=datetime.date.today().isoformat()
def w(i,u,t,s='termine'): return dict(id=i,universe=u,title=t,status=s,progress=300,total=300,data_json=json.dumps({'finishedAt':jour,'genre':'Science-fiction'} if s=='termine' else {}),updated_at=jour+' 10:00:00')
db=[w('1','livre','Dune'),w('2','livre','Ubik'),w('3','film','Arrival')]
notes=[dict(id=f'n{i}',work_id='1',title='Dune',universe='livre',content=c,created_at=jour+' 10:00:00') for i,c in enumerate(['Le pouvoir use ceux qui le veulent le moins.','Paul doute beaucoup.','Le désert est un personnage.'])]
memoire={}; envois=[]; refus=[]
def handle(route):
    r=route.request; p=r.url.split('https://x.test')[1].split('?')[0]
    j=lambda d:route.fulfill(body=json.dumps(d),content_type='application/json')
    if p=='/api/works':
        if r.method=='POST':
            x=r.post_data_json; db.append(dict(w('9',x['universe'],x['title'],x['status']),data_json=json.dumps(x))); return j({'ok':True,'id':'9'})
        return j(db)
    if p=='/api/recap':
        if r.method=='PUT': memoire.clear(); memoire.update(r.post_data_json); return j({'ok':True})
        return j(memoire)
    if p=='/api/me': return j({'name':'antoine','owner':True})
    if p=='/api/reflections': return j(notes)
    if p=='/api/dismissed':
        if r.method=='POST': refus.append(r.post_data_json)
        return j([])
    if p=='/api/gemini':
        q=r.post_data_json['contents'][0]['parts'][0]['text']; envois.append(q)
        rep={'text':'Tu es revenu sur le pouvoir dans Dune.'} if 'Résume-les' in q else [
            {'type':'livre','title':'Livre inventé','creator':'Personne Nulle','source':'Dune','theme':'le pouvoir'},
            {'type':'livre','title':'Les Rois maudits','creator':'Maurice Druon','source':'Dune','quote':'Le pouvoir use','theme':'le pouvoir','change':'un roman historique'}]
        return j({'candidates':[{'content':{'parts':[{'text':json.dumps(rep)}]}}]})
    if p=='/api/books/search': return j({'results':[{'title':'Les Rois maudits','author':'Maurice Druon','year':'1955','pages':300}]})
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':844}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/')
    pg.wait_for_selector('#recap-gift:not(.hidden)')
    assert pg.inner_text('#recap-title')=='Bravo Antoine, quel semestre !'
    assert pg.inner_text('#recap-sub')=='2 livres lus et 1 film vu'
    assert 'à partir de 3 impressions' in pg.inner_text('#recap-synthesis')
    pg.click('#recap-synthesis summary'); assert pg.locator('#recap-synthesis-notes li').count()==3
    pg.screenshot(path=SORTIE+'bilan-periode.png')
    pg.click('#recap-gift')
    assert pg.inner_text('#recap-gift-title')=='Les Rois maudits', 'un titre invérifiable ne doit pas être offert'
    assert pg.inner_text('#recap-gift-link')=='Tu as écrit sur « Dune » : « Le pouvoir use »'
    pg.screenshot(path=SORTIE+'bilan-cadeau.png')
    pg.click('#recap-gift-add'); pg.wait_for_timeout(600)
    assert db[-1]['title']=='Les Rois maudits' and db[-1]['status']=='a_voir' and memoire['gift']['status']=='accepted'
    pg.click('#modal-recap [value=cancel]')
    # Rechargement : pas de seconde fenêtre ; le profil permet de la revoir sans rien redemander à l'IA.
    n=len(envois); pg.reload(); pg.wait_for_timeout(800); assert not pg.is_visible('#modal-recap')
    pg.click('#btn-profile'); pg.click('[data-profile=bilan]'); pg.click('#btn-recap'); pg.wait_for_selector('#modal-recap[open]'); pg.wait_for_timeout(500)
    assert len(envois)==n and not pg.is_visible('#recap-gift') and pg.is_visible('#recap-synthesis')
    pg.click('#recap-next'); pg.wait_for_timeout(700)
    assert not pg.is_visible('#modal-recap') and pg.is_visible('#reco-panel'), 'propositions attendues'
    # Six mois plus tard : la fenêtre suivante félicite d'avoir accepté le cadeau.
    memoire['last']='2020-01-01'; pg.goto('https://x.test/'); pg.wait_for_selector('#modal-recap[open]')
    assert 'Les Rois maudits' in pg.inner_text('#recap-cheer'), pg.inner_text('#recap-cheer')
    assert not errs, errs; print('bilan de période à l\'écran : vérifié'); b.close()
