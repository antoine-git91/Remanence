# L'ajout d'une œuvre terminée : l'œuvre, puis la date, la note et l'impression. « Passer » n'invente pas de date.
exec(open(ICI+'/_photo.py').read())
import datetime
today=datetime.date.today().isoformat(); saved=[]; notes=[]; rows=[]; photo=[{'title':'Fondation','universe':'livre'}]
def handle(route):
    r=route.request; p=r.url.split('https://x.test')[1].split('?')[0]
    j=lambda d:route.fulfill(body=json.dumps(d),content_type='application/json')
    if p=='/api/works':
        if r.method=='POST':
            d=r.post_data_json; saved.append(d); i=d.get('id') or f'n{len(saved)}'; rows[:]=[x for x in rows if x['id']!=i]
            rows.append(dict(id=i,universe=d['universe'],title=d['title'],status=d['status'],tmdb_id=None,tmdb_url=None,poster_url=None,progress=0,total=0,data_json=json.dumps(d),updated_at='2026-01-01 00:00:00'))
            return j({'ok':True,'id':i})
        return j(rows)
    if p=='/api/reflections' and r.method=='POST': notes.append(r.post_data_json); return j({'ok':True})
    if p=='/api/gemini': return j({'candidates':[{'content':{'parts':[{'text':json.dumps(photo)}]}}]})
    if p=='/api/books/search': return j({'results':[{'title':'Dune','author':'Frank Herbert','publisher':'Pocket','year':'1965','pages':928,'synopsis':'Sur Arrakis, une famille arrive pour gouverner. '*6,'sourceUrl':'https://books.google.com/x','posterUrl':''}]})
    if p=='/api/settings': return j({'ai_notice':'oui','tour':'oui','welcome':'oui','recap':'jamais','revisit':'non','portrait_signal':'off','news_seen':'99.0','cheer':'sobre'})
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch()
    def page():
        pg=b.new_page(viewport={'width':390,'height':700},device_scale_factor=2); pg.route('https://x.test/**',handle); pg.goto('https://x.test/'); pg.click('[data-universe=livre]'); pg.wait_for_timeout(500); return pg
    pg=page(); v=pg.is_visible; t=lambda n=600: pg.wait_for_timeout(n); go='#form-add-work [type=submit]'; label=lambda: pg.inner_text(go)
    def choisir(statut):
        pg.click('#btn-open-add'); t(); pg.fill('#search-q','dune'); pg.press('#search-q','Enter'); t(900); pg.locator('#search-results li').first.click(); t(); pg.click(f'[data-status-pick={statut}]')
    # Le statut se voit sans faire défiler, au-dessus du résumé.
    choisir('a_voir'); top=lambda s: pg.evaluate("s=>document.querySelector(s).getBoundingClientRect().top",s)
    assert top('#status-label')<top('#add-summary') and label()=='Ajouter' and not v('#btn-add-skip')
    pg.click('[data-status-pick=en_cours]'); assert label()=='Ajouter'
    pg.click('[data-status-pick=termine]'); assert label()=='Suivant' and not v('#finished-year') and not v('#modal-add .starpick')
    pg.screenshot(path=SORTIE+'dt1.png')
    # Un double toucher sur « Suivant » n'ajoute rien.
    pg.dblclick(go); t(); assert not saved and v('#finished-year') and v('#modal-add .starpick') and v('#work-reflection') and not v('#add-summary') and not v('[data-status-pick=termine]')
    low=lambda: round(pg.evaluate("document.querySelector('#form-add-work [type=submit]').getBoundingClientRect().bottom")); bas=low(); pg.click('#btn-add-back'); t(); assert low()==bas, 'les boutons ne bougent pas'; pg.click(go); t()
    assert label()=='Ajouter' and v('#btn-add-skip') and pg.inner_text('#modal-add-title')=='Ta lecture' and v('#add-preview-title')
    assert pg.evaluate("document.querySelector('#finished-year').getBoundingClientRect().top<document.querySelector('.starpick').getBoundingClientRect().top")
    pg.screenshot(path=SORTIE+'dt2.png')
    # Passer disparaît dès qu'on a rempli quelque chose ; il revient si on l'efface.
    pg.click('[data-star="4"]'); assert not v('#btn-add-skip'); pg.click('[data-star="4"]'); assert v('#btn-add-skip')
    pg.fill('#work-reflection','Le désert.'); assert not v('#btn-add-skip')
    # La flèche et le retour du téléphone ramènent à l'œuvre, les réponses restent.
    pg.click('[data-star="5"]'); pg.click('#btn-add-back'); t(); assert v('#add-summary') and label()=='Suivant' and pg.inner_text('#modal-add-title')=='Ajouter un livre'
    pg.click(go); t(); assert pg.input_value('#work-reflection')=='Le désert.' and pg.input_value('#work-rating')=='5'
    pg.screenshot(path=SORTIE+'dt3.png')
    pg.keyboard.press('Escape'); t(); assert v('#modal-add') and v('#add-summary') and not v('#modal-abandon')
    pg.click(go); t(); pg.click(go); t(900)
    assert saved[-1]['rating']==5 and saved[-1]['finishedAt']==today and notes[-1]['content']=='Le désert.', saved[-1]
    # Déjà notée : pas d'étoiles dans le bandeau.
    assert v('#finish-banner') and not v('#finish-stars') and not v('.cheer'); pg.screenshot(path=SORTIE+'dt4.png'); pg.close()
    # Passer : ni note, ni date, ni bandeau.
    rows.clear(); pg=page(); v=pg.is_visible; choisir('termine'); pg.click(go); t(); pg.click('#btn-add-skip'); t(900)
    assert saved[-1]['status']=='termine' and saved[-1]['finishedAt']=='' and not saved[-1]['rating'] and not v('#finish-banner') and not v('#modal-add'), saved[-1]
    # L'ajout suivant repart du début, avec la date du jour.
    rows.clear(); pg.close(); pg=page(); v=pg.is_visible; choisir('termine'); pg.click(go); t(); pg.select_option('#finished-year','2019'); assert not v('#btn-add-skip'); pg.click(go); t(900)
    assert saved[-1]['finishedAt'].startswith('2019'), saved[-1]
    assert pg.inner_text('#finish-title')=='« Dune » est dans tes terminés'; pg.close()
    # Saisie à la main, pour un film : le titre est demandé au premier temps, et rappelé au second.
    pg=page(); v=pg.is_visible; pg.click('[data-universe=film]'); pg.click('#btn-open-add'); pg.click('#btn-add-manual'); t(); pg.click('[data-status-pick=termine]'); pg.click(go); t()
    assert not v('#finished-year'), 'titre vide : on reste'
    pg.fill('#work-title','Paprika'); pg.click(go); t(); assert v('#finished-year') and pg.inner_text('#modal-add-title')=='Ton film' and pg.inner_text('#add-preview-title')=='Paprika'; pg.close()
    # Modifier garde tous les champs sur un écran, la note devant la date.
    pg=page(); v=pg.is_visible; pg.click('[data-view=termine]'); pg.locator('.card').first.click(); t(); pg.click('#btn-edit-work'); t()
    assert v('#finished-year') and v('#modal-add .starpick') and label()=='Valider' and not v('#btn-add-skip')
    assert pg.evaluate("document.querySelector('#finished-year').getBoundingClientRect().top>document.querySelector('.starpick').getBoundingClientRect().top"); pg.screenshot(path=SORTIE+'dt5.png'); pg.close()
    # De « À découvrir » à « Terminé » depuis la fiche : le même écran, sans premier temps.
    def decouverte(univers='livre'):
        rows[:]=[dict(id='w1',universe=univers,title='Ubik',status='a_voir',tmdb_id=None,tmdb_url=None,poster_url=None,progress=0,total=200,data_json=json.dumps({'creators':{'author':'Philip K. Dick'},'genre':'Science-fiction','owned':True,'why':'Une raison'}),updated_at='2026-01-01 00:00:00')]
        p=page(); p.click(f'[data-universe={univers}]'); p.click('[data-view=a_voir]'); p.locator('.card').first.click(); p.wait_for_timeout(600); p.click('[data-quick-status=termine]'); return p
    n=len(saved); pg=decouverte(); v=pg.is_visible; pg.click('#quick-submit'); t()
    assert len(saved)==n and v('#finished-year') and v('#modal-add .starpick') and v('#work-reflection') and v('#btn-add-skip') and v('#add-preview-title') and not v('#work-title') and not v('#btn-delete-work') and not v('#btn-cancel-edit')
    assert pg.inner_text('#edit-head')=='Ta lecture' and pg.input_value('#finished-year')==today[:4]
    assert pg.evaluate("document.querySelector('#finished-year').getBoundingClientRect().top<document.querySelector('.starpick').getBoundingClientRect().top")
    pg.screenshot(path=SORTIE+'dt8.png')
    # Retour sans rien saisir : la fiche, rien d'enregistré. Après une saisie, la question est posée.
    pg.keyboard.press('Escape'); t(); assert v('#modal-detail') and not v('#modal-add') and len(saved)==n
    pg.click('#quick-submit'); t(); pg.fill('#work-reflection','Tout se défait.'); pg.keyboard.press('Escape'); t(); assert v('#modal-abandon'); pg.click('#modal-abandon [value=""]'); t()
    pg.select_option('#finished-year','2015'); pg.click('[data-star="4"]'); pg.click(go); t(1200); d=saved[-1]
    assert len(saved)==n+1 and d['id']=='w1' and d['status']=='termine' and d['finishedAt'].startswith('2015') and d['rating']==4 and d['progress']==200 and d['owned'] and d['genre']=='Science-fiction' and d['why']=='Une raison', d
    assert notes[-1]=={'workId':'w1','content':'Tout se défait.'} and v('#finish-banner') and not v('#finish-stars') and not v('dialog[open]')
    pg.screenshot(path=SORTIE+'dt9.png'); pg.close()
    # « Passer » : ni note, ni date, ni bandeau ; la fiche à jour reste. « Modifier » retrouve ensuite son écran.
    pg=decouverte(); v=pg.is_visible; pg.click('#quick-submit'); t(); pg.click('#btn-add-skip'); t(1200)
    assert saved[-1]['status']=='termine' and saved[-1]['finishedAt']=='' and not saved[-1]['rating'] and not v('#finish-banner') and v('#modal-detail') and not v('#modal-add'), saved[-1]
    pg.click('#btn-edit-work'); t(); assert pg.inner_text('#edit-head')=='Modifier le livre' and v('#work-title') and v('#btn-cancel-edit') and not v('#btn-add-skip') and not v('#work-reflection'); pg.close()
    # D'« En cours » à « Terminé » : on vient de finir, rien de plus n'est demandé.
    rows[0]['status']='en_cours'; pg=page(); v=pg.is_visible; pg.click('[data-view=en_cours]'); pg.locator('.card').first.click(); t(); pg.click('[data-quick-status=termine]'); pg.click('#quick-submit'); t(900)
    assert not v('#modal-add') and v('#finish-banner') and v('#finish-stars'); pg.close()
    # Une seule œuvre gardée sur une photo, en « Terminé » : la date est demandée.
    def importer(titres):
        rows.clear(); photo[:]=[{'title':x,'universe':'livre'} for x in titres]; p=page(); p.set_input_files('#photo-upload-input',SORTIE+'c.png'); p.wait_for_selector('#import-body:not(.hidden)'); p.wait_for_timeout(600); return p
    pg=importer(['Fondation','Ubik']); v=pg.is_visible; assert not v('#detected-year')
    pg.select_option('#detected-all','termine'); assert not v('#detected-year'), 'plusieurs : pas de date'
    pg.locator('#detected-list input[type=checkbox]').nth(1).uncheck(); assert v('#detected-year') and pg.input_value('#detected-year')==today[:4]
    pg.screenshot(path=SORTIE+'dt6.png')
    pg.locator('#detected-list input[type=checkbox]').nth(1).check(); assert not v('#detected-year')
    pg.click('#btn-add-detected'); pg.wait_for_selector('#import-action:not(.hidden)'); assert [s['finishedAt'] for s in saved[-2:]]==['',''], saved[-2:]; pg.close()
    pg=importer(['Fondation']); pg.locator('#detected-list select[data-status]').select_option('termine'); pg.locator('#detected-list select[data-note]').select_option('5')
    assert pg.evaluate("(()=>{const a=document.querySelector('#detected-list').getBoundingClientRect(),d=document.querySelector('#detected-year').getBoundingClientRect();return d.top>=a.top&&d.bottom<=a.bottom+1})()"), 'date cachée'
    pg.screenshot(path=SORTIE+'dt7.png'); pg.click('#btn-add-detected'); pg.wait_for_selector('#import-action:not(.hidden)')
    assert saved[-1]['finishedAt']==today and saved[-1]['rating']==5, saved[-1]
    print('ajout en deux temps : ok'); b.close()
