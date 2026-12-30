import json,mimetypes
from playwright.sync_api import sync_playwright
exec(open(ICI+'/series_regroupement.py').read().split('meta=lambda')[0].replace("    if p.startswith('/api/'): return j([])","""    if p=='/api/gemini':
        prompt=r.post_data_json['contents'][0]['parts'][0]['text']; prompts.append(prompt)
        return j({'candidates':[{'content':{'parts':[{'text':json.dumps([{'name':'Dune','total':6,'items':[{'i':0,'number':1},{'i':1,'number':2},{'i':99,'number':3}]},{'name':'Seul','total':3,'items':[{'i':3,'number':1}]},{'name':'Autre','total':0,'items':[{'i':2,'number':2},{'i':4,'number':3}]}])}]}}]})
    if p=='/api/tmdb/search/movie': return j({'results':[{'id':121,'title':'Les Deux Tours','release_date':'2002-12-18'}]})
    if p=='/api/tmdb/movie/121': return j({'id':121,'runtime':179,'belongs_to_collection':{'id':119,'name':'Le Seigneur des anneaux - Saga'},'genres':[],'credits':{'crew':[]}})
    if p=='/api/tmdb/collection/119': return j({'name':'Le Seigneur des anneaux - Saga','parts':[{'id':122,'release_date':'2003-12-17'},{'id':120,'release_date':'2001-12-19'},{'id':121,'release_date':'2002-12-18'},{'id':999,'release_date':'2031-01-01'}]})
    if p.startswith('/api/'): return j([])"""))
prompts=[]
meta=lambda i:json.loads(next(d for d in db if d['id']==i)['data_json'])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':760}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/'); pg.click('[data-universe=livre]'); pg.click('[data-view=termine]')
    pg.click('#btn-notifications'); pg.locator('.reminders__item', has_text='série').filter(has_text='Dune').click(); pg.click('#serie-group'); pg.wait_for_selector('#modal-group[open]')
    assert pg.input_value('#group-name')=='Dune' and pg.locator('#group-list li').count()==4, (pg.input_value('#group-name'),pg.locator('#group-list li').all_inner_texts())
    pg.click('#form-group button[type=submit]'); pg.wait_for_timeout(900)
    assert meta('1')['series']['name']=='Dune' and not pg.locator('.reminders__item', has_text='série').count(); pg.click('#btn-page-back'); pg.wait_for_timeout(400); assert pg.locator('.card--stack').count()==1
    pg.click('[data-universe=film]'); pg.click('[data-view=a_voir]'); pg.click('#btn-open-add'); pg.fill('#search-q','tours'); pg.press('#search-q','Enter'); pg.click('#search-results li'); pg.wait_for_timeout(500)
    print('saga',pg.input_value('#work-series'),pg.input_value('#work-series-number'),pg.input_value('#work-series-total'),errs); b.close()
