exec(open(ICI+'/_photo.py').read())
db={'id':'f1','universe':'film','title':'Vieux film','status':'termine','tmdb_id':5,'tmdb_url':None,'poster_url':None,'progress':0,'total':90,'data_json':'{"year":"1970"}','updated_at':'2026-01-01 00:00:00'}
saved=[]
def handle(route):
    r=route.request; u=r.url.split('https://x.test')[1]; p=u.split('?')[0]
    j=lambda d,s=200:route.fulfill(status=s,body=json.dumps(d),content_type='application/json')
    if p=='/api/works/complete':
        d=json.loads(r.post_data); saved.append(d); db['data_json']=json.dumps({'year':'1970','synopsis':d['synopsis']}); db['poster_url']=d['posterUrl']; return j({'ok':True})
    if p=='/api/works': return j([db])
    if p=='/api/gemini': return j({'candidates':[{'content':{'parts':[{'text':'Un homme part.'}]}}]})
    if p=='/api/tmdb/movie/5/images': return j({'posters':[{'file_path':'/a.jpg'}]})
    if p=='/api/tmdb/movie/5': return j({'id':5,'overview':'A man leaves.' if 'en-US' in u else '','poster_path':None})
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':844}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.route('https://image.tmdb.org/**',lambda r:r.fulfill(path=SORTIE+'c.png',content_type='image/png')); pg.goto('https://x.test/')
    pg.click('.tabs__btn[data-universe=film]'); pg.click('[data-view=termine]'); pg.click('.card'); pg.wait_for_timeout(1000)
    print(pg.inner_text('#detail-sheet'), pg.is_visible('#detail-cover'), saved, errs)
    b.close()
