exec(open(ICI+'/_photo.py').read())
def work(t,s,p,total,upd,meta=None):
    return {'id':t,'universe':'livre','title':t,'status':s,'tmdb_id':None,'tmdb_url':None,'poster_url':None,'progress':p,'total':total,'data_json':json.dumps(meta or {}),'updated_at':upd}
import datetime
now=datetime.datetime.utcnow().strftime('%Y-%m-%d %H:%M:%S')
w=[work('Ubik','en_cours',10,400,now)]
prefs={'cheer':'sobre','coach':'complice'}; posts=[]; gem=[]; msgs=[]
def handle(route):
    r=route.request; u=r.url.split('https://x.test')[1]; p=u.split('?')[0]
    j=lambda d:route.fulfill(body=json.dumps(d),content_type='application/json')
    if p=='/api/works':
        if r.method=='POST':
            d=json.loads(r.post_data); w[0].update(status=d['status'],progress=d.get('progress',0),data_json=json.dumps(d),updated_at=now); return j({'ok':True,'id':'Ubik'})
        return j(w)
    if p=='/api/settings':
        if r.method=='POST': d=json.loads(r.post_data); prefs[d['key']]=d['value']; posts.append(d); return j({'ok':True})
        return j(prefs)
    if p=='/api/me': return j({'name':'','owner':True})
    if p=='/api/coach':
        if r.method=='POST': d=json.loads(r.post_data); msgs.append({'id':str(len(msgs)),'role':d['role'],'content':d['content']}); return j({'ok':True})
        return j(msgs)
    if p=='/api/gemini': gem.append(json.loads(r.post_data)); return j({'candidates':[{'finishReason':'STOP','content':{'parts':[{'text':'ok ?'}]}}]})
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':760},device_scale_factor=2); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/'); pg.click('[data-universe=livre]')
    def prog(n,s='en_cours'):
        if not pg.is_visible('#modal-detail'): pg.click('.card')
        pg.click('[data-tab=fiche]'); pg.click(f'[data-quick-status={s}]')
        if pg.is_visible('#quick-progress'): pg.fill('#quick-progress',str(n))
        pg.click('#form-quick-progress [type=submit]'); pg.wait_for_timeout(600)
        t=pg.locator('.cheer').all_inner_texts(); print(n,s,[x.replace('\n',' / ') for x in t],'ouverte',pg.is_visible('#modal-detail'))
        if t: pg.click('.cheer')
    prog(30); prog(120); prog(220)
    w[0]['updated_at']='2026-01-01 00:00:00'; pg.reload(); pg.click('[data-universe=livre]'); prog(230)
    pg.click('#btn-profile'); pg.wait_for_timeout(400)
    print('bilan:',pg.is_visible('text=Auteurs et réalisateurs'),pg.is_visible('#pref-cheer')); pg.screenshot(path=SORTIE+'pr1.png')
    pg.click('#btn-settings'); pg.wait_for_timeout(300)
    print('réglages:',pg.is_visible('text=Auteurs et réalisateurs'),pg.is_visible('#pref-cheer'))
    pg.select_option('#pref-cheer','motivant'); pg.select_option('#pref-coach','contradicteur'); pg.wait_for_timeout(400); pg.screenshot(path=SORTIE+'pr2.png'); print(posts)
    pg.click('#btn-profile'); pg.wait_for_timeout(400); pg.click('#btn-profile'); pg.wait_for_timeout(400); pg.click('[data-universe=livre]')
    prog(330)
    pg.click('.card'); pg.click('[data-tab=coach]'); pg.fill('#coach-input','bonjour'); pg.click('#form-coach [type=submit]'); pg.wait_for_timeout(600)
    print('ton coach', 'Il aime débattre' in gem[-1]['systemInstruction']['parts'][0]['text']); pg.click('#modal-detail [value=cancel]')
    prog(400,'termine'); pg.wait_for_timeout(200)
    print('bandeau', pg.evaluate("getComputedStyle(document.getElementById('finish-banner')).position"), errs)
    pg.screenshot(path=SORTIE+'pr3.png'); pg.click('#finish-close')
    prefs['cheer']='aucun'; w[0].update(status='a_voir',progress=0); pg.reload(); pg.click('[data-universe=livre]'); pg.click('[data-view=a_voir]'); prog(5); print(errs)
    b.close()
