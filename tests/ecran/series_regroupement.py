import json,mimetypes
from playwright.sync_api import sync_playwright
root=RACINE
def w(i,t,s,m={}): return dict(id=i,universe='livre',title=t,status=s,progress=3,total=9,data_json=json.dumps(m),updated_at='2026-12-01 10:00:00')
db=[w('1','Dune, tome 1','termine',{'creators':{'author':'Frank Herbert'},'rating':4}),w('2','Dune, tome 2','termine'),w('3','Dune, tome 3','en_cours'),w('4','Ubik','termine'),w('5','Dune, tome 4','a_voir')]
def handle(route):
    r=route.request; u=r.url.split('https://x.test')[1]; p=u.split('?')[0]
    j=lambda d:route.fulfill(body=json.dumps(d),content_type='application/json')
    if p=='/api/works':
        if r.method=='POST':
            x=r.post_data_json; i=x.get('id') or str(len(db)+1); db[:]=[d for d in db if d['id']!=i]+[dict(id=i,universe=x['universe'],title=x['title'],status=x['status'],progress=x['progress'],total=x['total'],data_json=json.dumps(x),updated_at='2026-12-01 10:00:00')]; return j({'ok':True,'id':i})
        return j(db)
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
meta=lambda i:json.loads(next(d for d in db if d['id']==i)['data_json'])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':760}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/'); pg.click('[data-universe=livre]'); pg.click('[data-view=termine]')
    card=lambda t:pg.locator('.card',has_text=t)
    card('tome 1').click(button='right'); card('tome 2').click(); pg.click('#selection-group')
    print('proposé:',pg.input_value('#group-name'),[pg.input_value(f'#group-list [data-id="{i}"]') for i in '12']); pg.fill('#group-total','6'); pg.click('#form-group button[type=submit]'); pg.wait_for_timeout(800)
    print('enregistré',meta('1')['series'],meta('1')['rating'],meta('2')['series'],'| piles',pg.locator('.card--stack').count(),'cartes',pg.locator('.card').count(),'barre',pg.is_visible('#selection-bar'))
    print(pg.inner_text('.card--stack').replace('\n',' | ')); pg.screenshot(path=SORTIE+'stack.png')
    for i,n in (('3','3'),('5','4')):
        pg.click('[data-view=%s]'%('en_cours' if i=='3' else 'a_voir')); pg.locator('.card').first.click(); pg.click('#btn-edit-work'); pg.click('#work-more summary'); pg.fill('#work-series','Dune'); pg.fill('#work-series-number',n); pg.click('#form-add-work button[type=submit]'); pg.wait_for_timeout(700); pg.keyboard.press('Escape')
    pg.click('[data-view=en_cours]'); print('seul:',pg.inner_text('.card').replace('\n',' | '),'| piles',pg.locator('.card--stack').count())
    pg.click('.card__series'); pg.wait_for_selector('#modal-series[open]'); print('vue:',pg.inner_text('#series-progress'),[t.replace('\n',' ') for t in pg.locator('.tile').all_inner_texts()]); pg.screenshot(path=SORTIE+'series.png')
    pg.fill('#series-total','5'); pg.press('#series-total','Tab'); pg.wait_for_timeout(900); print('total 5 →',[meta(i)['series']['total'] for i in '1235'],pg.locator('.tile').count())
    pg.locator('.tile--missing').first.click(); print('manquant: série',pg.input_value('#work-series'),pg.input_value('#work-series-number'),'statut',pg.input_value('#work-status'),'recherche',pg.input_value('#search-q'),'auteur',pg.input_value('#creator-author')); pg.keyboard.press('Escape'); pg.keyboard.press('Escape')
    pg.click('.card .card__title'); pg.click('.tile--here'); print('fiche:',pg.inner_text('[data-series]')); pg.click('[data-series]'); print('vue depuis fiche',pg.is_visible('#modal-series'),'fiche fermée',not pg.is_visible('#modal-detail')); pg.keyboard.press('Escape')
    pg.click('.card .card__title'); pg.click('.tile--here'); pg.click('[data-quick-status=termine]'); pg.click('#form-quick-progress button[type=submit]'); pg.wait_for_timeout(600)
    pg.click('#finish-close'); pg.click('[data-view=termine]'); print('après tome 3 terminé:',pg.inner_text('.card--stack').replace('\n',' | '),meta('3')['series'])
    pg.click('.card--stack'); print('pile → vue',pg.is_visible('#modal-series')); pg.keyboard.press('Escape'); pg.locator('.card--stack').click(button='right'); print('pile cochée:',pg.inner_text('#selection-count'),errs); b.close()
