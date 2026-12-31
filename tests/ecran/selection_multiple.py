import json,mimetypes
from playwright.sync_api import sync_playwright
root=RACINE
db=[dict(id=str(i),universe='livre',title=f'Livre {i}',status='termine',progress=3,total=9,data_json=json.dumps({'rating':4,'genre':'SF'}),updated_at='2026-12-01 10:00:00') for i in range(5)]
posts=[]; dels=[]
def handle(route):
    r=route.request; u=r.url.split('https://x.test')[1]; p=u.split('?')[0]
    j=lambda d,s=200:route.fulfill(status=s,body=json.dumps(d),content_type='application/json')
    if p=='/api/works':
        if r.method=='POST':
            w=r.post_data_json; posts.append(w); [d.update(status=w['status']) for d in db if d['id']==w['id']]; return j({'ok':True})
        if r.method=='DELETE':
            i=u.split('id=')[1]
            if i=='4': return j({'error':'refus'},500)
            dels.append(i); db[:]=[d for d in db if d['id']!=i]; return j({'ok':True})
        return j(db)
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); ctx=b.new_context(viewport={'width':390,'height':760},has_touch=True,is_mobile=True); pg=ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/'); pg.click('[data-universe=livre]'); pg.click('[data-view=termine]')
    st=lambda l:print(l,'| barre',pg.is_visible('#selection-bar'),pg.inner_text('#selection-count') if pg.is_visible('#selection-bar') else '','| cochées',pg.locator('.card--selected').count(),'| fiche',pg.locator('dialog[open]').count())
    def box(i): return pg.locator('.card').nth(i).bounding_box()
    cdp=ctx.new_cdp_session(pg)
    def touch(t,x,y): cdp.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[] if t=='touchEnd' else [{'x':x,'y':y}]})
    c=box(0); x,y=c['x']+50,c['y']+100
    touch('touchStart',x,y); pg.wait_for_timeout(800); touch('touchEnd',x,y); pg.wait_for_timeout(300); st('appui long tactile')
    pg.locator('.card').nth(1).tap(); pg.wait_for_timeout(200); st('toucher une 2e')
    pg.locator('.card').nth(0).tap(); pg.wait_for_timeout(200); st('décocher la 1re'); pg.screenshot(path=SORTIE+'sel.png')
    pg.click('#selection-cancel'); st('annuler')
    pg.locator('.card').nth(0).tap(); pg.wait_for_timeout(300); st('toucher simple'); pg.keyboard.press('Escape')
    touch('touchStart',x,y); [ (touch('touchMove',x,y-15*k), pg.wait_for_timeout(30)) for k in range(1,8)]; pg.wait_for_timeout(700); touch('touchEnd',x,y); pg.wait_for_timeout(300); st('défilement')
    pg.evaluate('scrollTo(0,0)'); pg.locator('.card').nth(0).click(button='right'); pg.locator('.card').nth(1).click(); st('clic droit')
    pg.select_option('#selection-status','a_voir'); pg.wait_for_timeout(600); st('statut'); print(' envoyés',[(w['id'],w['status'],w['rating'],w['genre'],w['progress']) for w in posts],'cartes',pg.locator('.card').count(),pg.inner_text('#toast-container').split('\n')[-1])
    pg.locator('.card').nth(0).click(button='right'); pg.click('#selection-all'); st('tout cocher'); pg.click('#selection-delete'); pg.click('#modal-confirm [value=yes]'); pg.wait_for_timeout(700); st('suppr avec un échec'); print(' supprimés',dels)
    pg.click('[data-view=a_voir]'); st('changer d\'onglet'); print(errs); b.close()
