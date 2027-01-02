# Ajout : recherche d'abord, puis photo ou saisie à la main, et une fiche courte.
exec(open(ICI+'/_photo.py').read().split("sent=[]")[0])
db=[]; saved=[]
def handle(route):
    r=route.request; u=r.url.split('https://x.test')[1]; p=u.split('?')[0]
    j=lambda d:route.fulfill(body=json.dumps(d),content_type='application/json')
    if p=='/api/me': return j({'name':'antoine','owner':True})
    if p=='/api/works':
        if r.method=='POST':
            saved.append(r.post_data_json); return j({'ok':True,'id':'9'})
        return j(db)
    if p=='/api/books/search': return j({'results':[{'title':'Dune','author':'Frank Herbert','publisher':'Pocket','pages':928}]})
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=RACINE+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':844}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/')
    t=lambda:pg.wait_for_timeout(500); v=pg.is_visible
    pg.click('[data-universe=livre]'); t()
    assert pg.inner_text('#btn-profile').strip()=='Profil'
    assert not pg.query_selector('#btn-photo'), 'icône photo encore dans l\'en-tête'
    pg.screenshot(path=SORTIE+'ajout-liste.png')
    # Recherche d'abord.
    pg.click('#btn-open-add'); t()
    assert v('#modal-search') and v('#add-choices') and not v('#rescue') and not v('#search-author')
    pg.screenshot(path=SORTIE+'ajout-recherche.png')
    pg.dispatch_event('#modal-search [value=cancel]','click'); t(); assert not v('dialog[open]'), 'une fenêtre reste ouverte'
    # Résultat choisi : fiche courte.
    pg.click('#btn-open-add'); pg.fill('#search-q','dune'); pg.press('#search-q','Enter'); t(); pg.click('#search-results li'); t()
    assert v('#add-preview') and not v('#work-title') and not v('#work-series') and not v('#work-rating')
    assert pg.inner_text('#add-preview-title')=='Dune' and '928 pages' in pg.inner_text('#add-preview-meta')
    assert v('#work-progress') and not v('#modal-add .starpick')
    pg.click('[data-status-pick=termine]'); assert not v('#work-progress')
    pg.click('#work-more summary'); assert v('#work-title') and v('#work-series')
    pg.click('#form-add-work [type=submit]'); t(); assert v('#modal-add .starpick') and v('#work-reflection')
    pg.click('[data-star="4"] svg'); assert pg.input_value('#work-rating')=='4'
    pg.screenshot(path=SORTIE+'ajout-fiche.png')
    pg.click('#form-add-work [type=submit]'); t()
    assert saved[-1]['title']=='Dune' and saved[-1]['status']=='termine' and saved[-1]['rating']==4 and saved[-1]['total']==928
    # Saisie à la main : ce qui a été tapé devient le titre.
    pg.click('#btn-open-add'); pg.fill('#search-q','Mon livre'); pg.click('#btn-add-manual'); t()
    assert v('#modal-add') and v('#work-title') and v('#creator-author') and pg.input_value('#work-title')=='Mon livre' and not v('#add-preview')
    # Retour à la recherche.
    pg.click('#btn-add-back'); t(); assert v('#modal-search'); pg.dispatch_event('#modal-search [value=cancel]','click'); t()
    assert v('#modal-add') and not v('#modal-search') and pg.input_value('#work-title')=='Mon livre', 'la saisie reste'
    # Fermer une fiche commencée demande confirmation.
    pg.keyboard.press('Escape'); t(); assert v('#modal-abandon') and 'ajout' in pg.inner_text('#modal-abandon h2')
    pg.click('#modal-abandon [value=""]'); t(); assert pg.input_value('#work-title')=='Mon livre'
    pg.dispatch_event('#modal-add .add-head [value=cancel]','click'); pg.click('#modal-abandon [value=yes]'); t(); assert not v('dialog[open]')
    # Photo ou image : la fiche vide se ferme, le choix de la source s'ouvre.
    pg.click('#btn-open-add'); pg.click('#btn-add-photo'); t()
    assert v('#modal-photo') and not v('#modal-add') and not v('#modal-search')
    with pg.expect_file_chooser(): pg.click('#btn-photo-upload')
    print('ajout : vérifié',errs); b.close()
