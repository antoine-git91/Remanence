import json,mimetypes
from playwright.sync_api import sync_playwright
root=RACINE
from PIL import Image
Image.new('RGB',(3000,2000),(120,40,40)).save(SORTIE+'photo.jpg')
db=[{'id':'0','universe':'livre','title':'Dune','status':'en_cours','progress':0,'total':0,'data_json':'{}','updated_at':'2026-12-26 10:00:00'}]
found=[{'title':t,'universe':'livre','author':'Frank Herbert','publisher':'Pocket'} for t in ['Dune','Le Messie de Dune','Les Enfants de Dune']]
def handle(route):
    r=route.request; path=r.url.split('https://x.test')[1]; p=path.split('?')[0]
    j=lambda d,s=200:route.fulfill(status=s,body=json.dumps(d),content_type='application/json')
    if p=='/api/works':
        if r.method=='POST':
            w=r.post_data_json; db.append(dict(id=str(len(db)),universe=w['universe'],title=w['title'],status=w['status'],progress=0,total=w['total'],poster_url=w.get('posterUrl'),data_json=json.dumps({k:v for k,v in w.items() if k!='posterUrl'}),updated_at='2026-12-26 10:00:00'))
            return j({'ok':True})
        return j(db)
    if p=='/api/gemini':
        import time
        b=r.post_data_json; print('image envoyee ko',len(b['contents'][0]['parts'][1]['inlineData']['data'])//1000); return j({'candidates':[{'content':{'parts':[{'text':json.dumps(found)}]}}]})
    if p=='/api/books/search': return j({'results':[{'title':'Le messie de Dune','author':'Frank Herbert','pages':300,'genre':'Science-fiction','posterUrl':''}]})
    if p=='/api/books/isbn': return j({'title':'Dune','author':'Frank Herbert','publisher':'Robert Laffont','pages':928,'year':'2020'})
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':760}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.route('https://x.test/**',handle); pg.goto('https://x.test/'); pg.click('[data-universe=livre]')
    pg.set_input_files('#photo-upload-input',SORTIE+'photo.jpg'); pg.wait_for_selector('#import-body:not(.hidden)')
    print('liste',pg.inner_text('#detected-list').replace('\n',' | ')); pg.screenshot(path=SORTIE+'multi.png')
    pg.click('.subtabs__btn[data-view=a_voir]'); print('utilisable pendant que la liste est ouverte: ok')
    pg.click('#import-toggle'); print('liste réduite',not pg.is_visible('#detected-list')); pg.click('#import-toggle')
    pg.select_option('#detected-all','termine'); print('pour toutes',pg.locator('#detected-list select[data-status]').evaluate_all('a=>a.map(x=>x.value)')); pg.locator('#detected-list select[data-status]').nth(1).select_option('en_cours'); assert pg.locator('#detected-list select[data-note]:visible').count()==pg.locator('#detected-list select[data-status]').count()-1; pg.locator('#detected-list select[data-note]').last.select_option('5'); pg.click('#btn-add-detected'); pg.wait_for_selector('#import-action:not(.hidden)'); print('bandeau',pg.inner_text('#import-sub'),'statuts',[w['status'] for w in db]); assert any('"rating": 5' in w.get('data_json','') or '"rating":5' in w.get('data_json','') or w.get('rating')==5 for w in db), 'note d\'import absente'
    print('bandeau',pg.inner_text('#import-banner').replace('\n',' | ')); pg.screenshot(path=SORTIE+'done.png')
    pg.click('#import-action'); pg.wait_for_timeout(500); print('bandeau fermé',not pg.is_visible('#import-banner'))
    print('grille',pg.inner_text('#works-grid').replace('\n',' '))
    pg.wait_for_timeout(4000); pg.click('#btn-open-add'); pg.click('#btn-open-search'); pg.fill('#search-q','9782221252055'); pg.click('#btn-search'); pg.click('.book-result')
    print('isbn',pg.input_value('#work-publisher'),pg.input_value('#work-total'))
    pg.set_input_files('#work-cover',SORTIE+'photo.jpg'); pg.wait_for_timeout(500)
    print('couverture ko',len(pg.input_value('#work-poster-url'))//1000,pg.is_visible('#cover-preview'))
    pg.click('#form-add-work button[type=submit]'); pg.wait_for_timeout(500); print('cartes avec image',pg.locator('img.card__poster').count(),'erreurs',errs); found[:]=[{'title':'Fondation','universe':'livre'}]
    pg.set_input_files('#photo-upload-input',SORTIE+'photo.jpg'); pg.wait_for_selector('#import-action:not(.hidden)')
    print('unique',pg.inner_text('#import-title'),'| modale ouverte',pg.locator('dialog[open]').count()); pg.screenshot(path=SORTIE+'single.png')
    pg.click('#import-action'); pg.click('#form-add-work button[type=submit]'); pg.wait_for_timeout(800); print('bandeau fermé après ajout',not pg.is_visible('#import-banner'))
    pg.unroute('https://x.test/**'); pg.route('https://x.test/**',lambda r:r.fulfill(status=503,body='{"error":"Gemini est saturé"}',content_type='application/json') if 'gemini' in r.request.url else handle(r))
    pg.set_input_files('#photo-upload-input',SORTIE+'photo.jpg'); pg.wait_for_selector('#import-close:not(.hidden)')
    print('erreur',pg.inner_text('#import-banner').replace('\n',' | '),errs); b.close()
