exec(open(ICI+'/_photo.py').read())
import datetime, time
w={'id':'w1','universe':'livre','title':'Dune','status':'en_cours','tmdb_id':None,'tmdb_url':None,'poster_url':None,'progress':0,'total':0,'data_json':'{"series":{"name":"Dune","number":1}}','updated_at':'2026-01-01 00:00:00'}
msgs=[]; gem=[]; ratings=[]
def handle(route):
    r=route.request; u=r.url.split('https://x.test')[1]; p=u.split('?')[0]
    j=lambda d,s=200:route.fulfill(status=s,body=json.dumps(d),content_type='application/json')
    if p=='/api/works':
        if r.method=='POST':
            d=json.loads(r.post_data); ratings.append(d.get('rating'))
            if d['status']=='termine' and d.get('finishedAt') is None: d['finishedAt']=datetime.date.today().isoformat()
            w.update(status=d['status'],data_json=json.dumps(d)); return j({'ok':True,'id':'w1'})
        return j([w])
    if p=='/api/coach':
        if r.method=='POST': d=json.loads(r.post_data); msgs.append({'role':d['role'],'content':d['content']}); return j({'ok':True})
        return j(msgs)
    if p=='/api/gemini': gem.append(route); return
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); errs=[]
    def page():
        pg=b.new_page(viewport={'width':390,'height':844},device_scale_factor=2); pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/'); pg.click('[data-universe=livre]'); return pg
    pg=page(); pg.click('.card'); pg.click('[data-quick-status=termine]'); pg.click('#form-quick-progress [type=submit]'); pg.wait_for_timeout(700)
    print(pg.inner_text('#finish-banner'))
    pg.click('#finish-stars [data-rating="4"]'); pg.wait_for_timeout(400); print('notes',ratings, pg.inner_text('#finish-stars'))
    pg.screenshot(path=SORTIE+'fn.png')
    text=pg.inner_text('#finish-banner')
    assert 'Tu es allé au bout' in text and '« Dune »' in text and "Envie d'en parler ?" in text and 'Voir la série' in text, text
    assert not pg.locator('.cheer').count() and not pg.locator('#finish-banner .chips').count(), 'un seul message à la fin'
    pg.click('#finish-talk'); pg.wait_for_timeout(800); assert 'À chaud' in msgs[0]['content'] and not gem, msgs
    pg.fill('#coach-input','La fin me travaille'); pg.click('#form-coach button'); pg.wait_for_timeout(500)
    print('typing',pg.is_visible('.msg--typing'), pg.is_disabled('#form-coach button'), [m['content'] for m in msgs]); pg.screenshot(path=SORTIE+'fn2.png')
    gem.pop().fulfill(status=200,body=json.dumps({'candidates':[{'content':{'parts':[{'text':'Laquelle ?'}]}}]}),content_type='application/json'); pg.wait_for_timeout(600)
    print('après',pg.is_visible('.msg--typing'), pg.is_disabled('#form-coach button'), pg.inner_text('#coach-messages'))
    pg.fill('#coach-input','encore'); pg.click('#form-coach button'); pg.wait_for_timeout(500)
    gem.pop().fulfill(status=503,body='{"error":{"message":"saturé"}}',content_type='application/json'); pg.wait_for_timeout(500)
    print('erreur', pg.is_visible('.msg--typing'), pg.input_value('#coach-input'))
    pg.close()
    for date in ['2019-05-02','2026-08-10',(datetime.date.today()-datetime.timedelta(days=12)).isoformat(),'']:
        for uni in ['livre','film']:
            pg=page()
            pg.evaluate("d=>document.dispatchEvent(new CustomEvent('work-finished',{detail:d}))",{'id':'absent','universe':uni,'title':'Dune','finishedAt':date})
            title=pg.inner_text('#finish-title'); recent=bool(date) and date>=(datetime.date.today()-datetime.timedelta(days=30)).isoformat()
            # Un mot de bravo seulement pour une œuvre finie depuis moins de 30 jours.
            assert (title!='« Dune » est dans tes terminés')==recent, (date,title)
            print(repr(date), title,'|',pg.inner_text('#finish-sub')); pg.close()
    assert not errs, errs; b.close()
