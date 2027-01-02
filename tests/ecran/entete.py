# En-tête : trois états sur toute la largeur, glissement, cloche, impressions au profil, séries repérées, nouveautés.
import json,mimetypes
from playwright.sync_api import sync_playwright
def w(i,title,status,updated='2999-01-01 00:00:00'):
    return {'id':str(i),'universe':'livre','title':title,'status':status,'tmdb_id':None,'tmdb_url':None,'poster_url':None,'progress':0,'total':300,'data_json':'{}','updated_at':updated}
works=[w(1,'Silo','a_voir'),w(2,'Silo - Origines','a_voir'),w(3,'Dune','a_voir'),w(4,'Germinal','termine'),w(5,'Emma','en_cours','2020-01-01 00:00:00')]
settings={'ai_notice':'oui','tour':'oui','recap':'jamais','revisit':'non','portrait_signal':'off','news_seen':''}; posted=[]
def handle(route):
    r=route.request; p=r.url.split('https://x.test')[1].split('?')[0]
    j=lambda d:route.fulfill(body=json.dumps(d),content_type='application/json')
    if p=='/api/works': return j(works)
    if p=='/api/settings':
        if r.method=='POST': x=r.post_data_json; posted.append(x); settings[x['key']]=x['value']
        return j(settings)
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=RACINE+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); errs=[]
    ctx=b.new_context(viewport={'width':360,'height':740},has_touch=True,is_mobile=True,device_scale_factor=2,service_workers='block')
    pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/'); t=lambda:pg.wait_for_timeout(600)
    pg.wait_for_selector('#modal-news[open]', timeout=15000); pg.wait_for_timeout(500); pg.screenshot(path=SORTIE+'nouveautes.png')
    assert 'Version 2.7' in pg.inner_text('#news-sub'); pg.click('.news__ok button'); t(); assert settings['news_seen']=='2.7'
    pg.reload(); pg.wait_for_timeout(2500); assert not pg.is_visible('#modal-news'), 'une seule fois'
    pg.click('[data-universe=livre]'); t()
    tabs=pg.locator('.subtabs').bounding_box(); assert tabs['width']>=320 and pg.locator('.subtabs__btn').count()==3
    assert pg.is_visible('#btn-notifications'), 'un rappel attend'
    cloche=pg.locator('#btn-notifications').bounding_box(); ia=pg.locator('#btn-ai').bounding_box()
    assert cloche['y']+cloche['height']<=ia['y'] and abs(cloche['x']+cloche['width']/2-ia['x']-ia['width']/2)<2, 'au-dessus d’IA'
    cdp=ctx.new_cdp_session(pg)
    def glisse(x0,x1,y=520,shot=None):
        point=lambda x:[{'x':x,'y':y}]
        cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':point(x0)})
        for i in range(1,11):
            cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':point(x0+(x1-x0)*i/10)}); pg.wait_for_timeout(20)
            if shot and i==6: pg.screenshot(path=SORTIE+shot)
        cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]}); t()
    actif=lambda:pg.inner_text('.subtabs__btn--active')
    assert actif()=='En cours'; assert pg.locator('.subtabs__btn').all_inner_texts()==['À découvrir','En cours','Terminés']; glisse(70,300,shot='glisse.png'); assert actif()=='À découvrir', actif()
    assert pg.locator('#works-grid > *').first.get_attribute('id')=='btn-reco' and pg.is_visible('#btn-reco')
    assert not pg.locator('#series-hint').count(), 'la série ne prend plus de place dans la liste'
    pg.screenshot(path=SORTIE+'entete.png')
    glisse(300,260); assert actif()=='À découvrir', 'trop court : on reste'
    # La nouvelle liste arrive du côté d'où l'on tire : de droite en glissant vers la gauche.
    pg.evaluate("""(()=>{const f=Element.prototype.animate; window.departs=[]; Element.prototype.animate=function(k,o){if(this.id==='works-grid')departs.push(k[0].translate); return f.call(this,k,o)}})()""")
    glisse(300,70); glisse(60,300); a,c=[float(x.split('px')[0]) for x in pg.evaluate('departs')]; assert a>0>c, (a,c)
    assert pg.locator('main .grid').count()==1, 'la copie de l’ancienne liste est retirée'
    ou=pg.url; pg.click('#btn-profile'); t(); choisi=lambda:pg.inner_text('.profile-tabs [aria-selected=true]')
    # L'écran qui arrive est bien le nouveau, pas la copie de celui qu'on quitte.
    pg.evaluate("(()=>{window.arrivees=[];const vrai=Element.prototype.animate;Element.prototype.animate=function(k,o){if(this.dataset.panel&&!this.getAttribute('aria-hidden'))arrivees.push(this.dataset.panel);return vrai.call(this,k,o)}})()")
    assert choisi()=='Portrait'; glisse(300,70,y=600); assert choisi()=='Bilan', choisi()
    assert pg.evaluate('arrivees')==['profil-bilan'], pg.evaluate('arrivees')
    assert pg.locator('[data-panel=profil-portrait], [data-panel=profil-bilan]').count()==2
    glisse(60,300,y=600); assert choisi()=='Portrait'
    pg.go_back(); t()
    glisse(300,70); glisse(300,70); assert actif()=='Terminés'; glisse(300,70); assert actif()=='Terminés', 'au bout'
    assert not pg.is_visible('#modal-detail'), 'glisser n’ouvre pas la fiche'
    glisse(60,300); assert actif()=='En cours'
    pg.click('#btn-notifications'); t(); ligne=pg.locator('.reminders__item', has_text='Silo'); assert '2 titres' in ligne.inner_text()
    pg.screenshot(path=SORTIE+'entete_rappels.png')
    ligne.click(); t(); assert pg.locator('#serie-list li').count()==2; pg.screenshot(path=SORTIE+'entete_serie.png')
    pg.click('#serie-group'); t(); assert pg.input_value('#group-name')=='Silo' and pg.locator('#group-list li').count()==2; pg.dispatch_event('#modal-group [value=cancel]','click'); t()
    pg.click('#btn-relances'); t(); assert pg.is_visible('#relances-on') and pg.is_visible('#btn-trigger-reminders'); pg.keyboard.press('Escape'); t()
    def ecarter(essai=0):
        # La liste peut se redessiner juste à ce moment : on attend que la ligne ait sa place.
        r=None
        for _ in range(20):
            r=ligne.bounding_box()
            if r: break
            pg.wait_for_timeout(100)
        assert r, pg.inner_text('main')[:200]
        y=r['y']+r['height']/2
        pg.mouse.move(r['x']+r['width']-30,y); pg.mouse.down(); pg.mouse.move(r['x']+30,y,steps=8); pg.mouse.up(); t()
        # La liste redessinée pendant le geste l'annule : on recommence.
        if ligne.count() and essai<2: ecarter(essai+1)
    ecarter(); assert not ligne.count() and pg.is_visible('#reminders-undo') and not pg.is_visible('#modal-serie')
    pg.click('#reminders-undo button'); t(); assert ligne.count()==1
    ecarter(); assert not ligne.count()
    pg.click('#btn-page-back'); t()
    if not pg.is_visible('#btn-notifications'): pg.evaluate("document.getElementById('btn-notifications').classList.remove('hidden')")
    pg.click('#btn-notifications'); t(); assert pg.is_visible('#reminders-panel') and not pg.is_visible('.subtabs') and pg.inner_text('#btn-page-back').strip()=='Retour'
    pg.click('#btn-page-back'); t(); assert pg.is_visible('.subtabs')
    pg.click('#btn-profile'); t(); pg.click('#btn-journal'); t(); assert 'Mes impressions' in pg.inner_text('#stats-panel')
    pg.click('#btn-page-back'); t(); assert pg.is_visible('#btn-journal')
    pg.click('#btn-help'); assert 'Version 2.7' in pg.inner_text('#app-version'); pg.click('#btn-news'); assert pg.is_visible('#modal-news'); pg.keyboard.press('Escape')
    assert [x['key'] for x in posted].count('news_seen')==1
    # Un nouveau compte : la version est notée, sans fenêtre.
    settings.update({'tour':'non','welcome':'oui','news_seen':''}); posted.clear()
    pg.goto('https://x.test/'); pg.wait_for_selector('#modal-offer[open]', timeout=15000); pg.click('#offer-see'); pg.click('#tour-skip'); pg.wait_for_timeout(1500)
    assert settings['news_seen']=='2.7' and not pg.is_visible('#modal-news')
    assert not errs, errs; print('en-tête : vérifié'); b.close()
