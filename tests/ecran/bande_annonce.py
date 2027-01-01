# Recherche de film : repère « déjà là », loupe qui ne choisit pas, bande-annonce lue puis arrêtée.
import json,mimetypes,io
exec(open(ICI+'/_photo.py').read().split("sent=[]")[0])
from PIL import Image,ImageDraw
def cover(c):
    im=Image.new('RGB',(120,180),c); ImageDraw.Draw(im).rectangle([14,20,106,60],outline=(240,240,230),width=3); b=io.BytesIO(); im.save(b,'PNG'); return b.getvalue()
db=[dict(id='a',universe='film',title='Le Phare',status='a_voir',progress=0,total=100,tmdb_id=1,poster_url='',data_json=json.dumps({'year':'2019'}),updated_at='2026-10-01 10:00:00')]
def handle(route):
    r=route.request; u=r.url
    if u.startswith('https://image.tmdb.org'): return route.fulfill(body=cover((60,90,120)),content_type='image/png')
    if u.startswith('https://www.youtube-nocookie.com'): return route.fulfill(body='<body style="margin:0;background:#333;color:#fff;font:20px sans-serif;display:grid;place-items:center;height:100vh">vidéo</body>',content_type='text/html')
    p=u.split('https://x.test')[1].split('?')[0]
    j=lambda d:route.fulfill(body=json.dumps(d),content_type='application/json')
    if p=='/api/works': return j(db)
    if p=='/api/settings': return j({'ai_notice':'oui','tour':'oui','recap':'jamais','revisit':'non','portrait_signal':'off'})
    if p=='/api/tmdb/search/movie': return j({'results':[{'id':1,'title':'Le Phare','release_date':'2019-05-01','poster_path':'/a.jpg'},{'id':2,'title':'Le Phare des absents','release_date':'2024-01-01','poster_path':'/b.jpg'}]})
    if p.endswith('/videos'): return j({'results':[{'site':'YouTube','type':'Trailer','key':'abcdefgh','name':'Bande-annonce VF','official':True}]})
    if p.startswith('/api/tmdb/movie/'): return j({'id':2,'runtime':110,'genres':[],'credits':{'crew':[]},'overview':'x'})
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=RACINE+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':844},service_workers='block'); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    for u in ('https://x.test/**','https://image.tmdb.org/**','https://www.youtube-nocookie.com/**'): pg.route(u,handle)
    pg.goto('https://x.test/'); t=lambda:pg.wait_for_timeout(600)
    pg.click('#btn-open-add'); pg.fill('#search-q','phare'); pg.press('#search-q','Enter'); t()
    items=pg.locator('#search-results li')
    assert 'Déjà dans ta liste' in items.nth(0).inner_text() and 'Déjà' not in items.nth(1).inner_text()
    pg.screenshot(path=SORTIE+'recherche-film.png')
    items.nth(1).locator('.loupe').click(); t(); assert pg.is_visible('#modal-zoom') and pg.is_visible('#modal-search'), 'la loupe ne choisit pas'
    assert '/w500/' in pg.get_attribute('#zoom-img','src'); pg.click('.zoom__close'); t()
    items.nth(1).click(); t(); pg.click('#add-trailer .trailer__open'); t()
    assert pg.is_visible('#modal-trailer') and 'youtube-nocookie.com/embed/abcdefgh' in pg.get_attribute('#trailer-frame','src')
    assert pg.inner_text('#trailer-version')=='En VF'; pg.screenshot(path=SORTIE+'bande-annonce.png')
    pg.click('#modal-trailer [value=cancel]'); t(); assert pg.get_attribute('#trailer-frame','src') is None and pg.is_visible('#modal-add')
    pg.dispatch_event('#modal-add .add-head [value=cancel]','click'); pg.wait_for_timeout(600); pg.dispatch_event('#modal-search [value=cancel]','click'); t(); pg.click('[data-view=a_voir]'); t(); pg.click('.card'); t()
    assert pg.is_visible('#detail-sheet .trailer__open')
    assert not errs, errs
    print('bande-annonce, loupe, repère : vérifiés'); b.close()
