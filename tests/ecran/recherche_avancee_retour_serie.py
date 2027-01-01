exec(open(ICI+'/_base.py').read())
db=[w('1','livre','Dune','termine',{'series':{'name':'Dune','number':1,'total':3},'publisher':'Pocket','format':'Poche','creators':{'author':'Frank Herbert'}}),dict(w('2','film','Dune 1','termine',{'series':{'name':'Saga Dune','number':1,'total':2},'format':'Blu-ray'}),tmdb_id=100)]
calls=[]
M=lambda i,t,y:{'id':i,'title':t,'release_date':y+'-01-01','vote_count':i}
def handle(route):
    r=route.request; u=r.url.split('https://x.test')[1]; p=u.split('?')[0]
    j=lambda d:route.fulfill(body=json.dumps(d),content_type='application/json')
    if p.startswith('/api/'): calls.append(u)
    if p=='/api/works': return j(db) if r.method=='GET' else j({'ok':True,'id':'9'})
    if p=='/api/books/search': return j({'results':[{'title':'Dune','publisher':'Pocket','source':'BnF'},{'title':'Les enfants de Dune 3','source':'BnF','publisher':'Pocket'},{'title':'Dune 2 : Le messie','source':'BnF','publisher':'Pocket','author':'Frank Herbert'}],'publisherMissing':'year=1900' in u})
    if p=='/api/tmdb/search/person': return j({'results':[{'id':7 if 'Denis' in u else 8,'name':'Denis Villeneuve' if 'Denis' in u else 'Zendaya'}]})
    if p=='/api/tmdb/person/7/movie_credits': return j({'crew':[dict(M(1,'Sicario','2015'),job='Director'),dict(M(2,'Dune','2021'),job='Director')]})
    if p=='/api/tmdb/person/8/movie_credits': return j({'cast':[M(2,'Dune','2021'),M(3,'Challengers','2024')]})
    if p=='/api/tmdb/movie/100': return j({'belongs_to_collection':{'id':5}})
    if p=='/api/tmdb/movie/101': return j({'id':101,'runtime':166})
    if p=='/api/tmdb/collection/5': return j({'name':'Saga Dune','parts':[M(100,'Dune 1','2021'),M(101,'Dune 2','2024')]})
    if p=='/api/tmdb/search/movie': return j({'results':[M(9,'Autre','2000')]})
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':760}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/')
    v=pg.is_visible; t=lambda:pg.wait_for_timeout(500); val=pg.input_value
    names=lambda:pg.locator('#search-results strong').all_inner_texts()
    pg.click('[data-universe=livre]'); pg.click('[data-view=termine]'); pg.click('.card')
    pg.click('[data-universe=film]') if False else None
    # retour à la série
    pg.click('#detail-sheet [data-series]'); t(); pg.click('#series-grid >> text=Tome 1'); t()
    bb=pg.locator('#btn-series-back').bounding_box(); print('retour visible',v('#btn-series-back'),'x',round(bb['x']),'y',round(bb['y'])); pg.screenshot(path=SORTIE+'back.png')
    pg.click('#btn-series-back'); t(); print('→ série',v('#modal-series'),v('#modal-detail'))
    pg.click('#series-grid >> text=Tome 1'); t(); pg.keyboard.press('Escape'); t(); print('Échap → série',v('#modal-series'))
    pg.click('#series-grid >> text=Tome 1'); t(); pg.evaluate("document.getElementById('modal-detail').close()"); t(); print('✕ quitte',not v('dialog[open]'))
    pg.click('.card'); t(); print('hors série: retour caché',not v('#btn-series-back')); pg.keyboard.press('Escape')
    # tome manquant
    pg.click('.card'); t(); pg.click('#detail-sheet [data-series]'); t(); calls.clear(); pg.click('#series-grid >> text=Tome 2'); t()
    print('fenêtre',v('#modal-search'),val('#search-q'),val('#search-publisher'),val('#search-author')); print(calls[-1]); print(names()); pg.screenshot(path=SORTIE+'adv.png')
    pg.click('#search-results li >> nth=0'); t(); print('fiche',val('#work-title'),val('#work-publisher'),val('#work-format'),val('#work-series'),val('#work-series-number'))
    pg.click('#btn-add-back'); pg.click('#search-more summary'); pg.fill('#search-year','1900'); pg.click('#btn-search'); t(); print(pg.inner_text('#search-notice')); pg.keyboard.press('Escape'); t(); assert not v('dialog[open]')
    pg.click('[data-universe=film]'); pg.click('[data-view=termine]'); pg.click('.card'); t(); pg.click('#detail-sheet [data-series]'); t(); pg.click('#series-grid >> text=Volet 2'); t()
    print('film',names(),val('#work-format')); pg.click('#search-results li >> nth=0'); t(); print(' →',val('#work-title'),val('#work-series'),val('#work-series-number'),val('#work-total')); pg.keyboard.press('Escape'); t(); assert v('#modal-search') and not v('#modal-abandon'); pg.keyboard.press('Escape'); t(); assert not v('dialog[open]')
    pg.click('#btn-open-add'); print('nouvel ajout',pg.inner_text('#search-title')); pg.click('#search-more summary')
    print('champs',v('#search-director'),v('#search-actor'),not v('#search-publisher'))
    pg.fill('#search-director','Denis Villeneuve'); pg.fill('#search-actor','Zendaya'); pg.click('#btn-search'); t(); print('réal+acteur',names())
    pg.fill('#search-actor',''); pg.fill('#search-year','2015'); pg.press('#search-year','Enter'); t(); print('réal+année',names())
    print(errs); b.close()
