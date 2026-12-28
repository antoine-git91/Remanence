# Le bouton grisé sous 10 œuvres commentées, la génération, la mise à jour et la désactivation.
import json,mimetypes
from playwright.sync_api import sync_playwright
root=RACINE
long='Une impression assez développée pour compter : ce personnage m\'a suivi plusieurs jours après la fin.'
works=[dict(id=str(i),universe='livre',title=f'Livre {i}',status='termine',progress=1,total=1,data_json='{}',updated_at='2026-12-01 10:00:00') for i in range(10)]
notes=[dict(id=f'n{i}',work_id=str(i),title=f'Livre {i}',universe='livre',content=long,private=0,created_at='2026-12-01 10:00:00') for i in range(9)]
stored={}; envois=[]
def handle(route):
    r=route.request; p=r.url.split('https://x.test')[1].split('?')[0]
    j=lambda d:route.fulfill(body=json.dumps(d),content_type='application/json')
    if p=='/api/works': return j(works)
    if p=='/api/reflections': return j(notes)
    if p=='/api/persona':
        if r.method=='PUT': stored.update(r.post_data_json)
        if r.method=='DELETE': stored.clear()
        return j(stored)
    if p=='/api/gemini': envois.append(r.post_data); return j({'candidates':[{'content':{'parts':[{'text':json.dumps({'title':'Le goût des personnages qui restent','text':'Tu sembles chercher des personnages qui t\'accompagnent après la dernière page.'})}]}}]})
    if p=='/api/me': return j({'name':'marie','owner':False})
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); errs=[]
    pg=b.new_page(viewport={'width':360,'height':740}); pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.route('https://x.test/**',handle); pg.goto('https://x.test/'); pg.wait_for_timeout(600)
    hauts=pg.eval_on_selector_all('.subtabs__btn','l=>[...new Set(l.map(e=>e.offsetTop))].length'); assert hauts==1
    assert pg.evaluate("(()=>{const l=[...document.querySelectorAll('.subtabs__btn')];return l.at(-1).getBoundingClientRect().right<=360})()"), 'sous-onglet coupé'
    pg.click('#btn-profile'); pg.wait_for_selector('.persona [data-write]')
    assert pg.is_disabled('.persona [data-write]') and '9 œuvres commentées sur 10' in pg.inner_text('.persona')
    notes.append(dict(notes[0],id='n9',work_id='9'))
    pg.click('#btn-page-back'); pg.click('#btn-profile'); pg.wait_for_selector('.persona [data-write]:not([disabled])')
    pg.click('.persona [data-write]'); pg.wait_for_selector('.persona [data-off]')
    assert stored['done']==10 and len(envois)==1 and pg.locator('.persona [data-write]').count()==0
    pg.screenshot(path=SORTIE+'profil-personnalise.png')
    stored['done']=5; pg.click('#btn-page-back'); pg.click('#btn-profile'); pg.wait_for_selector('text=Mettre à jour')
    pg.once('dialog',lambda d:d.accept()); pg.click('.persona [data-off]'); pg.wait_for_selector('.persona [data-write]'); assert not stored
    assert not errs, errs; print('profil personnalisé : vérifié'); b.close()
