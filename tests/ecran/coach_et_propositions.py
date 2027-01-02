import json,mimetypes
from playwright.sync_api import sync_playwright
root=RACINE
works=[{'id':'1','universe':'livre','title':'Dune','status':'en_cours','progress':120,'total':600,'data_json':'{"rating":4}'}]
dismissed=[]; calls=[]; coach=[]
def handle(route):
    r=route.request; u=r.url.split('https://x.test')[1]; p=u.split('?')[0]
    j=lambda d:route.fulfill(body=json.dumps(d),content_type='application/json')
    if p=='/api/works':
        if r.method=='POST':
            w=r.post_data_json; works.append(dict(id=str(len(works)+1),universe=w['universe'],title=w['title'],status=w['status'],progress=0,total=w['total'],data_json=json.dumps(w))); return j({'ok':True})
        return j(works)
    if p=='/api/reflections': return j([{'id':'n','work_id':'1','content':'Le pouvoir corrompt les prophètes','created_at':'2026-12-26 10:00:00','title':'Dune','universe':'livre'}])
    if p=='/api/coach':
        if r.method=='POST': coach.append(r.post_data_json); return j({'ok':True})
        return j(coach)
    if p=='/api/dismissed':
        if r.method=='POST': dismissed.append(r.post_data_json); return j({'ok':True})
        return j(dismissed)
    if p=='/api/gemini':
        b=r.post_data_json; calls.append(b)
        if b.get('systemInstruction',{}).get('parts',[{}])[0].get('text','').startswith('Tu présentes'): return j({'candidates':[{'content':{'parts':[{'text':json.dumps({'histoire':'Un savant quitte sa lune.','ton':'Posé.','contexte':'1974.','entrer':'','article':False})}]}}]})
        if 'systemInstruction' in b: return j({'candidates':[{'content':{'parts':[{'text':'Pas si sûr.'}]}}]})
        ideas=[{'title':t,'originalTitle':t,'creator':'Ursula Le Guin','year':'1974','reason':'Lien avec ta note sur le pouvoir.'} for t in ['Livre inventé','Les Dépossédés','La Main gauche de la nuit','Dune']]
        return j({'candidates':[{'content':{'parts':[{'text':json.dumps(ideas)}]}}]})
    if p=='/api/books/search':
        from urllib.parse import unquote
        q=unquote(u); return j({'results':[{'title':t,'author':'Ursula K. Le Guin','year':1974,'pages':400,'posterUrl':''} for t in ['Les Dépossédés','La Main gauche de la nuit'] if t in q]})
    f='/index.html' if p=='/' else p
    if p.startswith('/api/'): return j([])
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':760}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/')
    pg.click('[data-universe=livre]'); pg.click('.card'); pg.click('#btn-open-notes'); pg.click('#reflections-list button[aria-label="Débattre avec le coach"]'); pg.wait_for_timeout(600)
    print('coach',pg.inner_text('#coach-messages').replace('\n',' | ')); print('note transmise','corrompt les prophètes' in calls[-1]['systemInstruction']['parts'][0]['text']); pg.screenshot(path=SORTIE+'l31.png')
    pg.evaluate("document.getElementById('modal-detail').close()"); pg.click('[data-view=a_voir]'); pg.click('#btn-reco'); pg.wait_for_selector('.reco__item'); pg.wait_for_timeout(500)
    print('propositions',pg.locator('.reco__item strong').all_inner_texts()); pg.screenshot(path=SORTIE+'l32.png')
    # La fenêtre fermée, la case montre ce qui attend ; la rouvrir, même après un rechargement, ne redemande rien.
    n=len(calls); pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
    def attend():
        case=pg.locator('#btn-reco'); assert 'idée' in case.inner_text() and 'reco-tile--ready' in case.get_attribute('class'), case.inner_text()
    attend(); pg.screenshot(path=SORTIE+'case_revoir.png')
    pg.reload(); pg.wait_for_timeout(600); pg.click('[data-universe=livre]'); pg.click('[data-view=a_voir]'); pg.wait_for_timeout(300); attend()
    pg.click('[data-universe=film]'); pg.wait_for_timeout(300); assert 'Me proposer' in pg.inner_text('#btn-reco')
    pg.click('[data-universe=livre]'); pg.click('#btn-reco'); pg.wait_for_timeout(600); assert pg.locator('.reco__item').count()>0 and len(calls)==n
    pg.locator('.reco__item >> text=Pas intéressé').first.click(); pg.wait_for_timeout(300)
    # La fiche d'une proposition : « Ce qu'il faut savoir » n'est demandé qu'au toucher, et suit l'œuvre ajoutée.
    n=len(calls); pg.locator('.reco__item strong').first.click(); pg.wait_for_selector('#preview-about .about-card'); assert len(calls)==n
    pg.click('#preview-about .about-card'); pg.wait_for_selector('#preview-about >> text=Un savant quitte sa lune.'); pg.screenshot(path=SORTIE+'fiche_savoir.png')
    pg.click('#preview-actions [data-do=plus]'); pg.wait_for_timeout(400)
    assert json.loads(works[-1]['data_json'])['about']['histoire']=='Un savant quitte sa lune.', works[-1]
    # « ✓ Ajouté » reste un instant avant que la carte s'en aille.
    assert 'Ajouté' in pg.locator('.reco__item').first.inner_text()
    pg.wait_for_timeout(1500); assert not pg.is_visible('#modal-reco') and 'Me proposer' in pg.inner_text('#btn-reco')
    print('refusé',dismissed,'liste',pg.inner_text('#works-grid').replace('\n',' '),'erreurs',errs); b.close()
