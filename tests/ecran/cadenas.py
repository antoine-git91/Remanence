# La notice à la première ouverture, le cadenas, et aucun envoi d'une impression verrouillée à l'IA.
import json,mimetypes
from playwright.sync_api import sync_playwright
root=RACINE
secret='Une confidence très personnelle'
db=[dict(id='1',universe='livre',title='Dune',status='en_cours',progress=3,total=300,data_json='{}',updated_at='2026-12-01 10:00:00')]
notes=[dict(id='n1',work_id='1',title='Dune',universe='livre',content='Belle écriture',created_at='2026-12-01 10:00:00',private=0)]
reglages={'cheer':'sobre','coach':'complice','recap':'jamais','ai_notice':'non'}; envois=[]; messages=[{'id':'m0','role':'user','content':'Débattons de cette impression : « '+secret+' »'}]
def handle(route):
    r=route.request; p=r.url.split('https://x.test')[1].split('?')[0]
    j=lambda d:route.fulfill(body=json.dumps(d),content_type='application/json')
    if p=='/api/works': return j(db)
    if p=='/api/settings':
        if r.method=='POST': x=r.post_data_json; reglages[x['key']]=x['value']
        return j(reglages)
    if p=='/api/reflections':
        if r.method=='POST': x=r.post_data_json; notes.append(dict(id='n2',work_id='1',title='Dune',universe='livre',content=x['content'],created_at='2026-12-02 10:00:00',private=int(x['private'])))
        if r.method=='PATCH': x=r.post_data_json; [n.update(private=int(x['private'])) for n in notes if n['id']==x['id']]
        return j(notes)
    if p=='/api/coach':
        if r.method=='POST': messages.append(dict(id=f'm{len(messages)}',**{k:r.post_data_json[k] for k in ('role','content')}))
        return j(messages)
    if p=='/api/gemini': envois.append(r.post_data); return j({'candidates':[{'content':{'parts':[{'text':'D\'accord.'}]},'finishReason':'STOP'}]})
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':844}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/')
    pg.wait_for_timeout(2500); pg.click('#btn-notifications'); pg.click('[data-notice]'); pg.wait_for_selector('#modal-ai[open]'); pg.screenshot(path=SORTIE+'notice-ia.png'); pg.click('#btn-ai-read'); pg.wait_for_timeout(300)
    assert reglages['ai_notice']=='oui'
    pg.reload(); pg.wait_for_timeout(600); assert not pg.is_visible('#modal-ai')
    pg.click('.tabs__btn[data-universe=livre]'); pg.click('.card'); pg.click('#btn-open-notes')
    pg.fill('#reflection-content',secret); pg.check('#reflection-private'); pg.click('#form-reflection button[type=submit]'); pg.wait_for_timeout(500)
    assert notes[-1]['private']==1 and not pg.is_checked('#reflection-private')
    ligne=pg.locator('.note',has_text=secret)
    assert 'Gardée pour moi' in ligne.inner_text() and ligne.locator('[aria-label="Débattre avec le coach"]').count()==0
    assert 'note--private' in ligne.get_attribute('class') and ligne.locator('.note__locked .ico').count()==1
    pg.screenshot(path=SORTIE+'cadenas.png')
    pg.click('#btn-detail-back'); pg.click('#btn-open-coach'); pg.click('[data-goal=debat]'); pg.wait_for_timeout(900)
    assert envois and all(secret not in e for e in envois), 'impression verrouillée envoyée'
    assert 'Belle écriture' in envois[-1]
    pg.click('#btn-detail-back'); pg.click('#btn-open-notes'); ligne.locator('.note__lock--on').click(); pg.wait_for_timeout(500); assert notes[-1]['private']==0
    pg.evaluate("document.getElementById('modal-detail').close()"); pg.click('#btn-profile'); pg.click('#btn-settings'); pg.click('#btn-ai-notice'); assert pg.is_visible('#modal-ai')
    assert not errs, errs; print('cadenas et notice : vérifiés'); b.close()
