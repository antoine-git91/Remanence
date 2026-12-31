# Fusion de deux fiches, menu qui dit où l'on est, retour direct à la liste, boutiques.
import json,mimetypes
exec(open(ICI+'/_photo.py').read().split("sent=[]")[0])
def w(i,t,p): return dict(id=i,universe='livre',title=t,status='termine',progress=300,total=300,poster_url='',data_json=json.dumps({'creators':{'author':'Jean Sorel'},'publisher':p,'rating':4,'finishedAt':'2025-03'}),updated_at='2026-10-01 10:00:00')
db=[w('a','La Maison du quai','Poche Lune'),w('b','La maison du quai : roman','Grand Quai'),dict(w('c','À lire un jour',''),status='a_voir')]; posted=[]
def handle(route):
    r=route.request; p=r.url.split('https://x.test')[1].split('?')[0]
    j=lambda d:route.fulfill(body=json.dumps(d),content_type='application/json')
    if r.method=='POST' and p.startswith('/api/works'): posted.append((p,r.post_data_json)); return j({'ok':True,'id':'a'})
    if p=='/api/works': return j(db)
    if p=='/api/settings': return j({'ai_notice':'oui','tour':'oui','recap':'jamais','revisit':'non','portrait_signal':'off'})
    if p=='/api/me': return j({'name':'antoine','owner':True})
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=RACINE+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':844}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/')
    t=lambda:pg.wait_for_timeout(500)
    pg.click('[data-universe=livre]'); pg.click('[data-view=termine]'); t()
    pg.locator('.card').nth(0).click(button='right'); assert not pg.is_visible('#selection-merge')
    pg.locator('.card').nth(1).click(); assert pg.inner_text('#selection-merge')=='Même livre'
    pg.click('#selection-merge'); t(); pg.screenshot(path=SORTIE+'fusion.png'); pg.click('#modal-merge [value=merge]'); t()
    assert posted[0][0]=='/api/works' and posted[0][1]['id']=='a' and posted[0][1]['editions'][0]['publisher']=='Grand Quai'
    assert posted[1]==('/api/works/merge',{'keep':'a','others':['b']})
    # Menu et retour : réglages, cloche, profil… un seul toucher ramène à la liste.
    pg.wait_for_timeout(3500)
    on=lambda s:pg.eval_on_selector(s,"e=>getComputedStyle(e).backgroundColor")!='rgba(0, 0, 0, 0)'
    assert on('.bar [data-universe=livre]') and not on('#btn-profile')
    pg.click('#btn-profile'); t(); assert on('#btn-profile') and not on('.bar [data-universe=livre]')
    assert pg.get_attribute('#btn-help','aria-label')=='Aide' and pg.get_attribute('#btn-settings','aria-label')=='Réglages'
    pg.screenshot(path=SORTIE+'profil.png')
    for _ in range(2):
        pg.click('#btn-settings'); t(); assert on('#btn-profile'); pg.click('#btn-reminders'); t(); pg.click('#btn-profile'); t()
    pg.click('#btn-settings'); t(); pg.click('#btn-page-back'); t()
    assert pg.is_visible('#btn-settings') and not pg.is_visible('#btn-page-back'), 'des réglages au profil'
    pg.click('.bar [data-universe=livre]'); t()
    assert pg.is_visible('#works-grid') and on('.bar [data-universe=livre]')
    # Boutiques.
    pg.click('[data-view=a_voir]'); t(); pg.click('.card'); t(); pg.click('.shop__open'); t()
    text=pg.inner_text('#modal-shop'); assert 'Fnac' in text and 'Rakuten' not in text
    assert not errs, errs
    print('fusion, menu, retour : vérifiés'); b.close()
