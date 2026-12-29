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
    assert row(0).locator('[data-cover] img').count()==1 and 'Voir les propositions (2)' in row(0).inner_text()
    assert row(1).locator('[data-cover] img').count()==0 and 'Couverture à choisir (2)' in row(1).inner_text()
    assert 'Déjà dans ta liste' in row(2).inner_text() and not row(2).locator('input').is_checked()
    row(1).locator('[data-toggle]').click(); pg.wait_for_timeout(300); pg.screenshot(path=SORTIE+'propositions.png')
    row(1).locator('[data-pick="0"]').click(); assert row(1).locator('[data-cover] img').count()==1
    row(2).locator('[data-dup]').select_option('update'); assert row(2).locator('input').is_checked()
    pg.click('#btn-add-detected'); pg.wait_for_selector('#import-action:not(.hidden)')
    s={w['title']:w for w in saved}
    assert s['Les Heures grises']['publisher']=='Poche Lune' or s['Les Heures grises']['publisher']=='Éditions du Quai'
    assert s['Le Phare']['posterUrl'].endswith('.png') and 'choice' not in s['Le Phare'] and 'result' not in s['Le Phare']
    q=s['La Maison du quai']; assert q['id']=='q' and q['status']=='termine' and q['rating']==5 and q['finishedAt']=='2025-03' and q['posterUrl'].endswith('d.png')
    # Saisie à la main d'une œuvre déjà là.
    saved.clear(); pg.wait_for_timeout(3500)
    def manual():
        pg.click('#btn-open-add'); pg.fill('#search-q','La Maison du quai'); pg.click('#btn-add-manual'); pg.fill('#creator-author','Jean Sorel'); pg.click('#form-add-work [type=submit]'); pg.wait_for_selector('#modal-duplicate[open]')
    manual(); pg.screenshot(path=SORTIE+'doublon.png'); pg.click('#modal-duplicate .btn--ghost[value=""]:has-text("Annuler")'); pg.wait_for_timeout(300)
    assert not saved and pg.is_visible('#modal-add')
    pg.click('#form-add-work [type=submit]'); pg.click('#modal-duplicate [value=update]'); pg.wait_for_timeout(600)
    assert saved[-1]['id']=='q' and saved[-1]['rating']==5 and saved[-1]['status']=='termine'
    manual(); pg.click('#modal-duplicate [value=both]'); pg.wait_for_timeout(600); assert not saved[-1].get('id')
    assert not errs, errs
    print('propositions et doublons : vérifiés'); b.close()
