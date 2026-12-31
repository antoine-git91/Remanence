# Fiche qui monte du bas : titre et auteur, coach et impressions dans la même fenêtre, fermeture en tirant.
exec(open(ICI+'/_photo.py').read())
def w(i,status,owned,poster=None): return {'id':str(i),'universe':'livre','title':f'Silo {i}','status':status,'tmdb_id':None,'tmdb_url':None,'poster_url':poster,'progress':0,'total':300,'data_json':json.dumps({'owned':owned,'creators':{'author':'Hugh Howey'},'synopsis':'Les origines des silos.'}),'updated_at':'2026-01-01 00:00:00'}
works=[w(1,'a_voir',False),w(2,'en_cours',True)]
def handle(route):
    p=route.request.url.split('https://x.test')[1].split('?')[0]
    j=lambda d:route.fulfill(body=json.dumps(d),content_type='application/json')
    if p=='/api/works': return j(works)
    if p=='/api/settings': return j({'ai_notice':'oui','tour':'oui','recap':'jamais','revisit':'non','portrait_signal':'off','news_seen':'99.0'})
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=RACINE+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); ctx=b.new_context(viewport={'width':360,'height':740},device_scale_factor=2,has_touch=True); pg=ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/'); pg.wait_for_timeout(1800)
    t=lambda:pg.wait_for_timeout(500); v=pg.is_visible; ouverte=lambda:pg.evaluate("document.getElementById('modal-detail').open")
    pg.click('[data-universe=livre]'); pg.click('[data-view=a_voir]'); pg.click('.card'); t()
    box=pg.locator('#modal-detail').bounding_box(); assert abs(box['y']+box['height']-740)<2, 'collée en bas'
    assert pg.inner_text('#detail-title')=='Silo 1' and pg.inner_text('#detail-creators')=='Hugh Howey'
    assert v('#btn-open-coach') and not v('#btn-open-notes') and v('#btn-owned') and v('#btn-edit-work') and not v('#btn-detail-back')
    assert 'Source\n—' in pg.inner_text('#detail-sheet'), 'un tiret quand la source manque'
    # Modifier : une seconde fenêtre par-dessus la fiche, qui ne bouge pas ; sans changement, « Annuler » la baisse sans rien demander.
    haut=lambda:round(pg.locator('#modal-detail').bounding_box()['y'])
    y=haut(); edit=lambda:pg.evaluate("document.getElementById('modal-add').open") and pg.is_visible('#form-add-work')
    carte=lambda:pg.locator('#modal-detail .tech-sheet__progress').bounding_box(); avant=carte()
    pg.click('#btn-edit-work'); t(); assert ouverte() and edit() and haut()==y and v('#modal-add') and round(pg.locator('#modal-add').bounding_box()['y'])==y, 'la fiche est recouverte'
    assert pg.inner_text('#edit-head')=='Modifier le livre' and not v('#modal-add .modal__header'); pg.screenshot(path=SORTIE+'ecrans_modifier.png')
    pg.click('#btn-cancel-edit'); t(); assert ouverte() and not edit() and not v('#modal-add') and not v('#modal-abandon') and haut()==y and carte()==avant
    # Sans changement, tirer la fenêtre du dessus ne ferme qu'elle.
    pg.click('#btn-edit-work'); t()
    h=pg.locator('#modal-add .edit-head').bounding_box(); pg.mouse.move(h['x']+40,h['y']+6); pg.mouse.down(); pg.mouse.move(h['x']+40,h['y']+260,steps=8); pg.mouse.up(); t()
    assert ouverte() and not edit() and carte()==avant
    # Fermée en tirant ou en touchant à côté, elle descend d'un trait : elle ne remonte jamais.
    suivre="""()=>{window.hauts=[];const d=document.getElementById('modal-add'),t0=performance.now();const f=()=>{if(d.open)hauts.push(d.getBoundingClientRect().top);if(performance.now()-t0<400)requestAnimationFrame(f)};f()}"""
    def tirer():
        h=pg.locator('#modal-add .edit-head').bounding_box(); pg.mouse.move(h['x']+40,h['y']+6); pg.mouse.down(); pg.mouse.move(h['x']+40,h['y']+200,steps=8); pg.evaluate(suivre); pg.mouse.up()
    for geste in (tirer, lambda:(pg.evaluate(suivre),pg.mouse.click(180,8))):
        pg.click('#btn-edit-work'); t(); geste(); t()
        hauts=pg.evaluate('hauts'); assert not edit() and len(hauts)>3 and all(b>=a-1 for a,b in zip(hauts,hauts[1:])), hauts
    # Avec un changement : Annuler, Échap, poignée tirée et touche à côté demandent confirmation.
    pg.click('#btn-edit-work'); t(); pg.fill('#work-title','Silo corrigé')
    def baisser():
        h=pg.locator('#modal-add .edit-head').bounding_box(); x0=h['x']+40; y0=h['y']+6
        pg.mouse.move(x0,y0); pg.mouse.down(); pg.mouse.move(x0,y0+250,steps=8); pg.mouse.up()
    for geste in (lambda:pg.click('#btn-cancel-edit'), lambda:pg.keyboard.press('Escape'), baisser, lambda:pg.mouse.click(180,15)):
        geste(); t(); assert v('#modal-abandon') and ouverte(), 'confirmation'
        if geste is baisser: pg.screenshot(path=SORTIE+'ecrans_abandon.png')
        pg.click('#modal-abandon [value=""]'); t(); assert edit() and pg.input_value('#work-title')=='Silo corrigé' and haut()==y
    pg.click('#btn-cancel-edit'); t(); pg.click('#modal-abandon [value=drop]'); t(); assert ouverte() and not edit() and pg.inner_text('#detail-title')=='Silo 1'
    # Enregistrer : la fiche est à jour dessous quand la fenêtre du dessus descend.
    pg.click('#btn-edit-work'); t(); pg.click('#form-add-work [type=submit]'); pg.wait_for_timeout(900); assert ouverte() and not edit()
    # L'ajout retrouve sa fenêtre ordinaire.
    pg.keyboard.press('Escape'); t(); pg.click('#btn-open-add'); t(); assert v('#modal-add .modal__header') and not v('#modal-add .edit-head') and pg.evaluate("!document.getElementById('modal-add').classList.contains('sheet')")
    pg.keyboard.press('Escape'); t(); pg.keyboard.press('Escape'); t(); pg.click('.card'); t()
    assert pg.locator('#btn-open-coach').bounding_box()['y']>pg.locator('#form-quick-progress').bounding_box()['y']+pg.locator('#form-quick-progress').bounding_box()['height'], 'boutons à part, sous la carte'
    pg.screenshot(path=SORTIE+'ecrans_fiche.png')
    pg.click('#btn-open-coach'); t(); assert v('#coach-input') and v('#btn-detail-back') and not v('#detail-title') and not v('#btn-open-coach') and pg.inner_text('#detail-sub-title')=='Silo 1'
    pg.screenshot(path=SORTIE+'ecrans_coach.png')
    pg.keyboard.press('Escape'); t(); assert ouverte() and v('#detail-title') and v('#btn-open-coach'), 'retour : la fiche'
    pg.keyboard.press('Escape'); t(); assert not ouverte()
    pg.click('[data-view=en_cours]'); pg.click('.card'); t()
    assert not v('#btn-owned') and v('#btn-open-coach') and v('#btn-open-notes')
    pg.screenshot(path=SORTIE+'ecrans_encours.png')
    pg.click('#btn-open-notes'); t(); assert v('#reflection-content'); pg.screenshot(path=SORTIE+'ecrans_notes.png')
    pg.click('#btn-detail-back'); t()
    # Tirer le contenu vers le bas ferme la fiche ; un petit geste la laisse.
    cdp=ctx.new_cdp_session(pg)
    def tirer(dy):
        touche=lambda type,y:cdp.send('Input.dispatchTouchEvent',{'type':type,'touchPoints':[] if type=='touchEnd' else [{'x':180,'y':y}]})
        touche('touchStart',200)
        for k in range(1,9): touche('touchMove',200+dy*k/8); pg.wait_for_timeout(20)
        touche('touchEnd',0); t()
    tirer(50); assert ouverte(), 'petit geste'
    tirer(220); assert not ouverte(), 'tirée vers le bas'
    assert not errs, errs
    print('écrans de la fiche : vérifiés'); b.close()
