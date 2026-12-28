exec(open(ICI+'/_photo.py').read())
w=[{'id':'w1','universe':'livre','title':'Dune','status':'en_cours','tmdb_id':None,'tmdb_url':None,'poster_url':None,'progress':100,'total':600,'data_json':'{}','updated_at':'2026-01-01 00:00:00'}]
msgs=[]; calls=[]; n=[0]
replies=[[{'text':'Début de la'}],[{'thought':True,'text':'PENSEE'},{'text':'Début de la '},{'text':'réponse entière.'}],[{'text':'Nouvelle réponse.'}]]
reasons=['MAX_TOKENS','STOP','STOP']
def handle(route):
    r=route.request; u=r.url.split('https://x.test')[1]; p=u.split('?')[0]
    j=lambda d,s=200:route.fulfill(status=s,body=json.dumps(d),content_type='application/json')
    if p=='/api/works': return j(w)
    if p=='/api/coach':
        if r.method=='POST': d=json.loads(r.post_data); n[0]+=1; msgs.append({'id':str(n[0]),'role':d['role'],'content':d['content']}); return j({'ok':True})
        if r.method=='DELETE': i=u.split('id=')[1]; msgs[:]=[m for m in msgs if m['id']!=i]; return j({'ok':True})
        return j(msgs)
    if p=='/api/reflections': return j([{'id':'a','work_id':'z','title':'Fondation','content':'Le destin ne m’intéresse pas','created_at':'2026-12-01 10:00:00'}])
    if p=='/api/gemini':
        calls.append(json.loads(r.post_data)); i=len(calls)-1
        return j({'candidates':[{'finishReason':reasons[i],'content':{'parts':replies[i]}}]})
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':844}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/')
    pg.click('[data-universe=livre]'); pg.click('.card'); pg.click('[data-tab=coach]'); pg.wait_for_timeout(400)
    pg.click('text=Où j\'en étais ?'); pg.wait_for_timeout(900)
    print(len(calls), pg.inner_text('#coach-messages')); print('autres notes', 'Fondation' in calls[-1]['systemInstruction']['parts'][0]['text'])
    pg.click('text=Relancer'); pg.wait_for_timeout(900)
    print([(m['role'],m['content'][:20]) for m in msgs], calls[-1]['contents'][-1]['parts'], errs)
    b.close()
