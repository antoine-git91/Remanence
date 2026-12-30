# Import par photo : propositions à déplier, choix, doublon ; puis doublon à la saisie.
import json,mimetypes,urllib.parse
exec(open(ICI+'/_photo.py').read().split("sent=[]")[0])
import io,base64
from PIL import Image,ImageDraw
def cover(color):
    im=Image.new('RGB',(120,180),color); d=ImageDraw.Draw(im); d.rectangle([14,20,106,60],outline=(240,240,230),width=3); b=io.BytesIO(); im.save(b,'PNG'); return b.getvalue()
covers={'a':cover((120,60,50)),'b':cover((40,80,120)),'c':cover((60,110,70)),'d':cover((110,90,40))}
Image.new('RGB',(600,400),(90,70,60)).save(SORTIE+'photo.jpg')
def res(t,a,p,y,c): return dict(title=t,author=a,publisher=p,year=y,pages=320,posterUrl=f'https://x.test/cov/{c}.png' if c else '')
catalogue={'Les Heures grises':[res('Les Heures grises : roman','Claire Valmont','Éditions du Quai','2024','a'),res('Les Heures grises','Claire Valmont','Poche Lune','2025','b')],
  'Le Phare':[res('Le Phare des absents','Marc Delorme','Albin','2019','c'),res('Le Phare','Autre Auteur','Noir','2011','d')],
  'La Maison du quai':[res('La Maison du quai','Jean Sorel','Poche Lune','2025','d')]}
found=[dict(title=t,universe='livre',author=a) for t,a in [('Les Heures grises','Claire Valmont'),('Le Phare','Nina Berg'),('La Maison du quai','Jean Sorel')]]
db=[dict(id='q',universe='livre',title='La Maison du quai',status='termine',progress=300,total=300,poster_url='',data_json=json.dumps({'creators':{'author':'Jean Sorel'},'rating':5,'finishedAt':'2025-03'}),updated_at='2026-10-01 10:00:00')]
saved=[]
def handle(route):
    r=route.request; u=r.url.split('https://x.test')[1]; p=u.split('?')[0]
    j=lambda d:route.fulfill(body=json.dumps(d),content_type='application/json')
    if p.startswith('/cov/'): return route.fulfill(body=covers[p[5]],content_type='image/png')
    if p=='/api/works':
        if r.method=='POST': saved.append(r.post_data_json); return j({'ok':True,'id':'n'})
        return j(db)
    if p=='/api/gemini': return j({'candidates':[{'content':{'parts':[{'text':json.dumps(found)}]}}]})
    if p=='/api/books/search':
        q=urllib.parse.parse_qs(u.split('?')[1])['q'][0]
        return j({'results':next((v for k,v in catalogue.items() if q.startswith(k)),[])})
    if p=='/api/settings': return j({'ai_notice':'oui','tour':'oui','recap':'jamais','revisit':'non','portrait_signal':'off'})
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=RACINE+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':844}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/')
    pg.click('[data-universe=livre]')
    pg.set_input_files('#photo-upload-input',SORTIE+'photo.jpg'); pg.wait_for_selector('#import-body:not(.hidden)'); pg.wait_for_timeout(1200)
    row=lambda i:pg.locator(f'#detected-list li[data-row="{i}"]')
    assert row(0).locator('[data-cover] img').count()==1 and 'Voir les 2 éditions' in row(0).inner_text()
    assert row(1).locator('[data-cover] img').count()==0 and 'Livre à choisir (2)' in row(1).inner_text()
    assert 'Déjà dans ta liste' in row(2).inner_text() and not row(2).locator('input').is_checked()
    assert pg.inner_text('#import-sub')=='à vérifier'
    haut=lambda s:pg.locator(s).bounding_box()['y']
    assert abs(haut('#import-title')-haut('#import-sub'))<8, 'titre et consigne sur une ligne'
    row(1).locator('[data-toggle]').click(); pg.wait_for_timeout(300); pg.screenshot(path=SORTIE+'propositions.png')
    assert pg.locator('#modal-editions .choices__name').count()==2
    pg.locator('#modal-editions [data-pick="0"]').click(); assert not pg.is_visible('#modal-editions')
    assert row(1).locator('[data-cover] img').count()==1 and 'Marc Delorme' in row(1).inner_text()
    row(0).locator('[data-toggle]').click(); assert pg.locator('#modal-editions .choices__name').count()==1 and pg.locator('#modal-editions .prop').count()==2
    assert pg.locator('#modal-editions .prop__num').all_inner_texts()==['1','2']
    pg.wait_for_timeout(300); pg.screenshot(path=SORTIE+'editions.png'); pg.click('#modal-editions [value=cancel]')
    row(2).locator('[data-dup]').select_option('update'); assert row(2).locator('input').is_checked()
    pg.click('#btn-add-detected'); pg.wait_for_selector('#import-action:not(.hidden)')
    s={w['title']:w for w in saved}
    assert s['Les Heures grises']['publisher']=='Poche Lune' or s['Les Heures grises']['publisher']=='Éditions du Quai'
    p2=s['Le Phare des absents']; assert p2['posterUrl'].endswith('.png') and p2['creators']['author']=='Marc Delorme' and 'choice' not in p2 and 'picked' not in p2
    q=s['La Maison du quai']; assert q['id']=='q' and q['status']=='termine' and q['rating']==5 and q['finishedAt']=='2025-03' and q['posterUrl'].endswith('d.png')
    # Saisie à la main d'une œuvre déjà là.
    saved.clear(); pg.wait_for_timeout(3500)
    def manual(publisher=''):
        pg.click('#btn-open-add'); pg.fill('#search-q','La Maison du quai'); pg.click('#btn-add-manual'); pg.fill('#creator-author','Jean Sorel')
        if publisher: pg.click('#work-more summary') if not pg.is_visible('#work-publisher') else None; pg.fill('#work-publisher',publisher)
        pg.click('#form-add-work [type=submit]'); pg.wait_for_selector('#modal-duplicate[open]')
    manual(); pg.screenshot(path=SORTIE+'doublon.png'); pg.click('#modal-duplicate .btn--ghost[value=""]:has-text("Annuler")'); pg.wait_for_timeout(300)
    assert not saved and pg.is_visible('#modal-add')
    pg.click('#form-add-work [type=submit]'); pg.click('#modal-duplicate [value=update]'); pg.wait_for_timeout(600)
    assert saved[-1]['id']=='q' and saved[-1]['rating']==5 and saved[-1]['status']=='termine'
    manual('Grand format'); pg.click('#modal-duplicate [value=add]'); pg.wait_for_timeout(600)
    assert saved[-1]['id']=='q' and saved[-1]['editions'][0]['publisher']=='Grand format'
    # Carte, fiche, puis changement d'édition affichée.
    db[0]['poster_url']='https://x.test/cov/a.png'
    db[0]['data_json']=json.dumps({'creators':{'author':'Jean Sorel'},'publisher':'Poche Lune','year':'2025','editions':[{'posterUrl':'https://x.test/cov/b.png','publisher':'Éditions du Quai','year':'2024'}]})
    pg.reload(); pg.wait_for_timeout(800); pg.click('[data-universe=livre]'); pg.click('[data-view=termine]'); pg.wait_for_timeout(500)
    assert '2 éditions' in pg.inner_text('#works-grid'); pg.screenshot(path=SORTIE+'pastille.png')
    pg.click('#works-grid .card'); pg.wait_for_selector('.editions'); pg.locator('.editions').scroll_into_view_if_needed(); pg.screenshot(path=SORTIE+'fiche-editions.png')
    saved.clear(); pg.click('.editions [data-show="0"]'); pg.wait_for_timeout(600)
    assert saved[-1]['publisher']=='Éditions du Quai' and saved[-1]['editions'][0]['publisher']=='Poche Lune'
    # Recherche classique : un même livre tient sur une ligne, ses éditions côte à côte.
    pg.wait_for_timeout(3500); pg.evaluate("document.querySelector('#modal-detail').close()"); pg.wait_for_timeout(300); pg.click('#btn-open-add'); pg.fill('#search-q','Les Heures grises'); pg.press('#search-q','Enter'); pg.wait_for_selector('.book-group')
    assert pg.locator('#search-results li').count()==1 and pg.locator('.book-group .prop').count()==2
    pg.screenshot(path=SORTIE+'recherche.png'); pg.locator('.book-group .prop').nth(1).click(); pg.wait_for_timeout(500)
    assert pg.input_value('#work-publisher')=='Poche Lune'
    assert not errs, errs
    print('propositions et doublons : vérifiés'); b.close()
