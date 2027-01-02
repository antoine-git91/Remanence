# Terminer une œuvre par chacun des chemins : ce qui est envoyé au serveur, et quand le coach invite.
import json,mimetypes,struct,zlib
from playwright.sync_api import sync_playwright
def png():
    def c(t,d): return struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d))
    return b'\x89PNG\r\n\x1a\n'+c(b'IHDR',struct.pack('>IIBBBBB',40,60,8,2,0,0,0))+c(b'IDAT',zlib.compress(b''.join(b'\0'+b'\x80\x40\x20'*40 for _ in range(60))))+c(b'IEND',b'')
open(SORTIE+'t.png','wb').write(png())
def fiche(status='en_cours',progress=40):
    return {'id':'w1','universe':'livre','title':'Dune','status':status,'tmdb_id':None,'tmdb_url':None,'poster_url':None,'progress':progress,'total':300,'data_json':'{}','updated_at':'2026-01-01 00:00:00'}
works=[]; sent=[]
def handle(route):
    r=route.request; p=r.url.split('https://x.test')[1].split('?')[0]
    j=lambda d:route.fulfill(body=json.dumps(d),content_type='application/json')
    if p=='/api/works':
        if r.method=='POST':
            d=r.post_data_json; sent.append(d)
            row=dict(id=d.get('id') or 'n1',universe=d['universe'],title=d['title'],status=d['status'],progress=d['progress'],total=d['total'],tmdb_id=None,tmdb_url=None,poster_url=None,data_json=json.dumps(d),updated_at='2026-12-01 00:00:00')
            works[:]=[w for w in works if w['id']!=row['id']]+[row]; return j({'ok':True,'id':row['id']})
        return j(works)
    if p=='/api/settings': return j({'ai_notice':'oui','tour':'oui','recap':'jamais','revisit':'non','portrait_signal':'off','news_seen':'99','cheer':'aucun'})
    if p=='/api/gemini': return j({'candidates':[{'content':{'parts':[{'text':json.dumps([{'title':'Ubik','universe':'livre','author':'Philip K. Dick'}])}]}}]})
    if p=='/api/books/search': return j({'results':[{'title':'Ubik','author':'Philip K. Dick','pages':280,'posterUrl':''}]})
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=RACINE+f,content_type=mimetypes.guess_type(f)[0])

# date : « aujourd'hui » laissée au serveur, inconnue (vide) ou saisie.
def resume(d,invite):
    date='serveur' if d.get('finishedAt') is None else (d['finishedAt'] and 'saisie') or 'inconnue'
    return {'statut':d['status'],'progression':d['progress'],'total':d['total'],'date':date,'invitation':invite}

resultats={}
with sync_playwright() as pw:
    b=pw.chromium.launch(); errs=[]
    def page(initial):
        works[:]=initial; sent.clear()
        ctx=b.new_context(viewport={'width':390,'height':844},service_workers='block')
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/'); pg.wait_for_timeout(2500); pg.click('[data-universe=livre]'); pg.wait_for_timeout(400)
        return pg
    def note(nom,pg):
        pg.wait_for_timeout(900); resultats[nom]=resume(sent[0],pg.is_visible('#finish-banner')); pg.context.close()

    pg=page([fiche()]); pg.click('.card'); pg.click('[data-quick-status=termine]'); pg.click('#quick-submit'); note('fiche',pg)
    pg=page([fiche()]); pg.click('.card'); pg.click('#btn-edit-work'); pg.wait_for_timeout(500); pg.click('[data-status-pick=termine]'); pg.click('#form-add-work button[type=submit]'); note('modifier',pg)
    pg=page([fiche()]); pg.click('#btn-open-add'); pg.click('#btn-add-manual'); pg.wait_for_timeout(500); pg.fill('#work-title','Silo'); pg.click('[data-status-pick=termine]'); pg.fill('#work-total','500') if pg.is_visible('#work-total') else pg.evaluate("document.getElementById('work-total').value='500'"); pg.click('#form-add-work button[type=submit]'); pg.wait_for_timeout(500); pg.click('#form-add-work button[type=submit]'); note('ajout',pg)
    for nom,choix in (("sélection, aujourd'hui",'today'),('sélection, date inconnue','unknown')):
        pg=page([fiche()]); pg.click('.card',button='right'); pg.select_option('#selection-status','termine'); pg.click(f'#modal-when [value={choix}]'); note(nom,pg)
    pg=page([fiche()]); pg.set_input_files('#photo-upload-input',SORTIE+'t.png'); pg.wait_for_selector('#import-body:not(.hidden)'); pg.locator('#detected-list select[data-status]').select_option('termine'); pg.click('#btn-add-detected'); pg.wait_for_selector('#import-action:not(.hidden)'); note('photo',pg)
    # Déjà terminée : on n'invite pas et on ne touche pas à la progression.
    pg=page([fiche('termine',120)]); pg.click('[data-view=termine]'); pg.click('.card'); pg.click('#btn-edit-work'); pg.wait_for_timeout(500); pg.click('#form-add-work button[type=submit]'); note('déjà terminée',pg)
    b.close()
for nom,r in resultats.items(): print(nom,json.dumps(r,ensure_ascii=False))
assert not errs, errs

# Terminer met la progression au total, quel que soit le chemin ; une œuvre déjà terminée n'est pas touchée.
for nom,r in resultats.items():
    assert r['progression']==(120 if nom=='déjà terminée' else r['total']), (nom,r)
    assert r['invitation']==(nom in ('fiche','modifier','ajout')), (nom,r)
