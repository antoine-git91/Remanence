# Coach : après une réponse, la question reste en haut et la réponse se lit depuis le début.
exec(open(ICI+'/_photo.py').read())
w=dict(id='1',universe='livre',title='Dune',status='en_cours',progress=30,total=900,data_json='{}',updated_at='2026-12-01 10:00:00')
msgs=[]
def handle(route):
    r=route.request; u=r.url.split('https://x.test')[1]; p=u.split('?')[0]
    j=lambda d:route.fulfill(status=200,body=json.dumps(d),content_type='application/json')
    if p=='/api/works': return j([w])
    if p=='/api/coach':
        if r.method=='POST': msgs.append({'id':str(len(msgs)),**{k:r.post_data_json[k] for k in ('role','content')}}); return j({'ok':True})
        return j(msgs)
    if p=='/api/gemini': return j({'candidates':[{'content':{'parts':[{'text':'Une longue réponse, ligne après ligne.\n'*60}]}}]})
    if p=='/api/settings': return j({'news_seen':'2.9','ai_notice':'oui','tour_seen':'oui'})
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':760}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/'); pg.wait_for_timeout(600)
    t=lambda: pg.wait_for_timeout(1200)
    pg.click('[data-universe=livre]'); t(); pg.click('[data-view=en_cours]'); t(); pg.click('.card'); t(); pg.click('#btn-open-coach'); t()
    gap=lambda: pg.evaluate("(()=>{const c=document.getElementById('coach-messages');return [...c.querySelectorAll('.msg--user')].at(-1).getBoundingClientRect().top-c.getBoundingClientRect().top})()")
    for n in (1,2):
        pg.fill('#coach-input',f'question {n}'); pg.click('#form-coach [type=submit]'); t()
        assert 0<=gap()<=16, gap()
    print('erreurs:',errs); assert not errs
    b.close()
print('ok')
