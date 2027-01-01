import json,mimetypes
from playwright.sync_api import sync_playwright
root=RACINE
def w(i,u,t,s,m={}): return dict(id=i,universe=u,title=t,status=s,progress=3,total=300,data_json=json.dumps(m),updated_at='2026-12-01 10:00:00')
db=[w('1','livre','Dune','termine',{'creators':{'author':'Frank Herbert'}}),w('2','livre','Ubik','termine'),w('3','film','Arrival','en_cours',{'creators':{'director':'Denis Villeneuve'}})]
def handle(route):
    r=route.request; u=r.url.split('https://x.test')[1]; p=u.split('?')[0]
    j=lambda d:route.fulfill(body=json.dumps(d),content_type='application/json')
    if p=='/api/works':
        if r.method=='POST':
            x=r.post_data_json; i=x.get('id') or str(len(db)+1); db[:]=[d for d in db if d['id']!=i]+[dict(w(i,x['universe'],x['title'],x['status']),data_json=json.dumps(x))]; return j({'ok':True,'id':i})
        return j(db)
    if p=='/api/books/author': return j({'results':[{'title':'Dune','author':'Frank Herbert'},{'title':'La ruche d\'Hellstrom : roman','author':'Frank Herbert','year':'1977','pages':300},{'title':'La ruche d\'Hellstrom','author':'Frank Herbert'}]})
    if p=='/api/tmdb/search/person': return j({'results':[{'id':7,'name':'Denis Villeneuve'}]})
    if p=='/api/tmdb/person/7/movie_credits': return j({'crew':[{'id':1,'job':'Director','title':'Sicario','release_date':'2015-09-01','vote_count':9},{'id':2,'job':'Producer','title':'Autre','release_date':'2015-01-01'},{'id':3,'job':'Director','title':'Arrival','release_date':'2016-11-01'}]})
    if p.startswith('/api/'): return j({} if 'tmdb' in p else [])
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':760}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/')
    vis=pg.is_visible
    pg.click('.card'); hs=[]
    for t in ('fiche','notes','coach'):
        if t!='fiche': pg.click(f'#btn-open-{t}')
        hs.append(pg.locator('#modal-detail').bounding_box()['height'])
        if t!='fiche': pg.click('#btn-detail-back')
    print('hauteurs',hs); pg.keyboard.press('Escape')
    pg.click('#btn-open-add'); pg.click('#btn-add-photo'); print('modale photo',vis('#modal-photo'),pg.locator('#btn-photo-camera').bounding_box()['height']); pg.screenshot(path=SORTIE+'photo.png')
    with pg.expect_file_chooser(): pg.click('#btn-photo-upload')
    print('fermée après choix',not vis('#modal-photo'))
    pg.click('#btn-notifications'); print('rappels: onglets',vis('.tabs'),'barre',vis('#toolbar'),'grille',vis('#works-grid'),'retour',vis('#btn-page-back'))
    pg.click('#btn-profile'); print('profil: onglets',vis('.tabs'),'rappels',vis('#reminders-panel'),'rubriques',pg.locator('#stats-panel summary').all_inner_texts()); pg.screenshot(path=SORTIE+'bilan.png')
    pg.go_back(); pg.wait_for_timeout(300); print('touche retour → bibliothèque',vis('.tabs'),vis('#toolbar'))
    pg.click('#btn-profile'); pg.click('[data-profile=bilan]'); pg.click('[data-panel=profil-bilan] [data-seg=livre]'); pg.click('[data-fold=annees-livre] summary'); pg.click('.year >> text=Sans date'); pg.click('#modal-year .entry >> text=Dune'); pg.click('#btn-edit-work'); pg.select_option('#finished-year','2025'); pg.select_option('#finished-month','04'); pg.click('#form-add-work button[type=submit]'); pg.wait_for_timeout(800)
    print('après validation: profil',not vis('.tabs'),'| fenêtre',pg.inner_text('#year-title'),'| reste',pg.locator('#modal-year .entry').all_inner_texts())
    pg.click('#modal-year .entry'); pg.evaluate("document.getElementById('modal-detail').close()"); pg.wait_for_timeout(300); print('fiche fermée → liste',vis('#modal-year'))
    pg.click('#modal-year .entry'); pg.click('#btn-edit-work'); pg.click('#btn-cancel-edit'); pg.wait_for_timeout(300); print('annuler → fiche',vis('#modal-detail')); pg.evaluate("document.getElementById('modal-detail').close()"); pg.wait_for_timeout(300); print(' puis liste',vis('#modal-year'))
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    pg.click('[data-profile=portrait]'); pg.click('.creators [data-creator="Frank Herbert"]'); pg.wait_for_selector('#creator-list li'); print('auteur:',pg.locator('#creator-list li').all_inner_texts()); pg.wait_for_timeout(900); pg.screenshot(path=SORTIE+'creator.png')
    pg.click('#creator-list .btn--primary'); pg.wait_for_timeout(600); print('ajout:',pg.inner_text('#creator-list .btn--primary'),db[-1]['title'],db[-1]['status'],'profil toujours',not vis('.tabs')); pg.keyboard.press('Escape')
    pg.click('.bar [data-universe=film]'); pg.wait_for_timeout(300); pg.click('[data-view=en_cours]'); pg.click('.card'); pg.click('#detail-creators [data-creator]'); pg.wait_for_selector('#creator-list li'); print('réalisateur:',pg.locator('#creator-list strong').all_inner_texts(),errs); b.close()
