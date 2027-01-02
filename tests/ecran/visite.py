# Première connexion : bienvenue, visite proposée, notice dans la cloche. Rien n'est envoyé à l'IA avant la bienvenue.
import json,mimetypes
from playwright.sync_api import sync_playwright
root=RACINE; reglages={}; ia=[]
def compte(**k):
    reglages.clear(); reglages.update(dict(ai_notice='non',tour='non',welcome='non',recap='jamais',revisit='non',portrait_signal='off',news_seen='') | k)
def handle(route):
    r=route.request; p=r.url.split('https://x.test')[1].split('?')[0]
    j=lambda d:route.fulfill(body=json.dumps(d),content_type='application/json')
    if p=='/api/gemini': ia.append(p); return j({})
    if p=='/api/me': return j({'name':'marie','owner':False})
    if p=='/api/settings':
        if r.method=='POST': x=r.post_data_json; reglages[x['key']]=x['value']
        return j(reglages)
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); errs=[]
    def ouvrir(largeur=360,hauteur=640):
        pg=b.new_page(viewport={'width':largeur,'height':hauteur},service_workers='block')
        pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/')
        return pg
    ouvert=lambda pg:pg.evaluate("[...document.querySelectorAll('dialog[open]')].map(d=>d.id)")
    def dans_l_ecran(pg,*boutons):
        for s in boutons:
            boite=pg.locator(s).bounding_box(); assert boite['y']+boite['height']<=pg.viewport_size['height'], (s,'hors écran')

    # Nouveau compte : la bienvenue ne se baisse pas, ni au clavier ni d'un toucher à côté.
    compte(); pg=ouvrir(); pg.wait_for_selector('#modal-welcome[open]'); pg.wait_for_timeout(600)
    texte=pg.inner_text('#modal-welcome'); assert all(m in texte for m in ['Gemini','se tromper','cadenas','médical','3114','112','reconnaître une couverture','dans la cloche']), texte
    assert pg.locator('#welcome-logo polygon').count()==4
    # Le 3114 se voit à l'ouverture, sans faire défiler.
    assert pg.inner_text('#modal-welcome .first__help')=='Si tu vas mal : 3114. Urgence : 112.'; dans_l_ecran(pg,'#modal-welcome .first__help')
    # Sur un petit téléphone elle défile jusqu'à la dernière ligne, le bouton restant en bas.
    fin=pg.locator('#modal-welcome .first__body > p.muted'); fin.scroll_into_view_if_needed(); dans_l_ecran(pg,'#modal-welcome .first__body > p.muted','#welcome-ok')
    pg.screenshot(path=SORTIE+'bienvenue-bas.png'); pg.evaluate("document.querySelector('#modal-welcome .first__body').scrollTop=0")
    assert pg.evaluate('document.activeElement.id')=='welcome-title'
    dans_l_ecran(pg,'#welcome-ok'); pg.screenshot(path=SORTIE+'bienvenue.png')
    haut=pg.locator('#modal-welcome').bounding_box()['height']; assert haut>=640*0.92
    for _ in range(3): pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    pg.mouse.click(5,5); pg.wait_for_timeout(300)
    pg.mouse.move(180,70); pg.mouse.down(); pg.mouse.move(180,500,steps=8); pg.mouse.up(); pg.wait_for_timeout(500)
    assert ouvert(pg)==['modal-welcome'] and reglages['welcome']=='non', ouvert(pg)
    pg.click('#welcome-ok'); pg.wait_for_selector('#modal-offer[open]'); pg.wait_for_timeout(600)
    assert reglages['welcome']=='oui' and not ia
    assert abs(pg.locator('#modal-offer').bounding_box()['height']-haut)<2, 'même hauteur'
    dans_l_ecran(pg,'#offer-later','#offer-see'); pg.screenshot(path=SORTIE+'visite-proposee.png')
    # Voir la visite : quatre écrans, « Précédent » à partir du deuxième.
    pg.click('#offer-see'); pg.wait_for_selector('#modal-tour[open]'); assert reglages['tour']=='oui'
    for n in range(4):
        pg.wait_for_timeout(500)
        assert pg.inner_text('#tour-count')==f'{n+1} sur 4' and pg.is_visible('#tour-prev')==(n>0)
        assert pg.evaluate("document.getElementById('tour-img').naturalWidth>0"), n
        assert pg.inner_text('#tour-skip')=='Quitter'; dans_l_ecran(pg,'#tour-next','#tour-skip')
        # L'image fixe, puis l'animation ; l'écran montré tient en entier au-dessus des boutons.
        nom=['ajouter','suivre','coach','proposer'][n]; pg.wait_for_function("n=>document.getElementById('tour-img').src.endsWith(`/img/visite-${n}-anime.webp`)",arg=nom)
        vue=pg.locator('#tour-img').bounding_box(); scene=pg.locator('.tour__stage').bounding_box()
        assert vue['width']>120 and vue['y']+vue['height']<=scene['y']+scene['height']+1,(n,vue,scene)
        pg.screenshot(path=SORTIE+f'visite-{n+1}.png')
        if n==0: assert 'toute une étagère' in pg.inner_text('#tour-text')
        if n==1: pg.click('#tour-prev'); pg.wait_for_timeout(200); assert pg.inner_text('#tour-count')=='1 sur 4'; pg.click('#tour-next')
        pg.click('#tour-next')
    pg.wait_for_timeout(500); assert ouvert(pg)==[]

    # La notice attend dans la cloche : la baisser ou la glisser ne la fait pas partir.
    pg.click('#btn-notifications'); pg.wait_for_timeout(500); ligne=pg.locator('[data-notice]')
    assert 'à lire' in ligne.inner_text(); pg.screenshot(path=SORTIE+'cloche.png')
    boite=ligne.bounding_box(); y=boite['y']+boite['height']/2
    pg.mouse.move(boite['x']+20,y); pg.mouse.down(); pg.mouse.move(boite['x']+330,y,steps=8); pg.mouse.up(); pg.wait_for_timeout(300)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
    if not ligne.is_visible(): pg.click('#btn-notifications'); pg.wait_for_timeout(500)
    ligne.click(); pg.wait_for_selector('#modal-ai[open]'); pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
    assert ligne.count()==1 and reglages['ai_notice']=='non'
    ligne.click(); pg.wait_for_selector('#modal-ai[open]'); pg.click('#btn-ai-read'); pg.wait_for_timeout(500)
    assert ligne.count()==0 and reglages['ai_notice']=='oui'
    pg.reload(); pg.wait_for_timeout(2500); assert ouvert(pg)==[] and not pg.is_visible('#btn-notifications')
    # La visite se revoit depuis l'aide ; la notice reste dans les Réglages.
    pg.click('#btn-profile'); pg.click('#btn-help'); pg.click('#btn-tour'); assert ouvert(pg)==['modal-tour']
    pg.click('#tour-skip'); pg.wait_for_timeout(400); assert ouvert(pg)==[]
    assert pg.locator('#btn-logout-header').count()==0
    assert pg.inner_text('.account-bar strong').lower()=='marie' and pg.locator('#btn-logout').count()==0 and pg.locator('#stats-panel [role=tab]').all_inner_texts()==['Portrait','Bilan']
    pg.click('#btn-settings'); pg.wait_for_timeout(300); assert pg.is_visible('#btn-logout') and pg.inner_text('#btn-page-back').strip()=='Retour au profil'
    pg.click('#btn-ai-notice'); assert ouvert(pg)==['modal-ai']; pg.click('#btn-ai-read'); pg.wait_for_timeout(300)
    pg.go_back(); pg.wait_for_timeout(300); assert pg.is_visible('#btn-settings') and not pg.is_visible('#btn-page-back')
    pg.close()

    # « Plus tard », ou la fenêtre baissée : pas de visite, ni au retour.
    for geste in ['bouton','échap']:
        compte(); pg=ouvrir(); pg.wait_for_selector('#modal-welcome[open]'); pg.click('#welcome-ok'); pg.wait_for_selector('#modal-offer[open]')
        pg.click('#offer-later') if geste=='bouton' else pg.keyboard.press('Escape')
        pg.wait_for_timeout(500); assert ouvert(pg)==[] and reglages['tour']=='oui', (geste,ouvert(pg))
        pg.reload(); pg.wait_for_timeout(2500); assert ouvert(pg)==[]; pg.close()
    # Appli fermée juste après la bienvenue : la visite est encore proposée.
    compte(welcome='oui'); pg=ouvrir(); pg.wait_for_selector('#modal-offer[open]'); pg.close()
    # Ancien compte qui a tout vu : rien. Qui n'en a vu qu'une partie : bienvenue, puis la visite reproposée.
    compte(tour='oui',ai_notice='oui'); pg=ouvrir(); pg.wait_for_timeout(3000); assert 'modal-welcome' not in ouvert(pg) and 'modal-offer' not in ouvert(pg) and reglages['welcome']=='non'; pg.close()
    compte(tour='oui'); pg=ouvrir(); pg.wait_for_selector('#modal-welcome[open]'); pg.click('#welcome-ok'); pg.wait_for_selector('#modal-offer[open]'); pg.close()
    # Moins d'animations demandées : l'image fixe reste.
    compte(tour='oui',ai_notice='oui',welcome='oui'); pg=ouvrir(); pg.emulate_media(reduced_motion='reduce'); pg.wait_for_timeout(2500); pg.evaluate("import('/features/app/tour.js').then(m=>{m.showTour()})"); pg.wait_for_timeout(1500)
    assert pg.evaluate("document.getElementById('tour-img').src").endswith('/img/visite-ajouter.webp'); pg.close()
    # Grand téléphone.
    compte(); pg=ouvrir(412,915); pg.wait_for_selector('#modal-welcome[open]'); pg.click('#welcome-ok'); pg.wait_for_selector('#modal-offer[open]'); pg.click('#offer-see'); pg.wait_for_timeout(900); pg.screenshot(path=SORTIE+'visite-grand.png')
    assert not ia and not errs, (ia,errs)
    print('première connexion : vérifiée'); b.close()
