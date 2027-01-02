# Bouton « IA » : demande libre, cartes vérifiées, renvoi vers le coach avec le message.
import json,mimetypes
exec(open(ICI+'/_photo.py').read().split("sent=[]")[0])
db=[dict(id='a',universe='film',title='Le Phare',status='a_voir',progress=0,total=100,tmdb_id=1,poster_url='',data_json='{}',updated_at='2026-10-01 10:00:00')]
asked=[]; added=[]
def handle(route):
    r=route.request; u=r.url
    p=u.split('https://x.test')[1].split('?')[0]
    j=lambda d:route.fulfill(body=json.dumps(d),content_type='application/json')
    if p=='/api/works':
        if r.method=='POST': added.append(r.post_data_json); return j({'ok':True,'id':'n'})
        return j(db)
    if p=='/api/settings': return j({'ai_notice':'oui','tour':'oui','recap':'jamais','revisit':'non','portrait_signal':'off'})
    if p=='/api/reflections': return j([{'id':'p','work_id':'a','content':'secret verrouillé très personnel','private':1,'created_at':'2026-10-01 10:00:00'}])
    if p=='/api/gemini':
        asked.append(r.post_data_json)
        if len(asked)==1: data={'reply':'Deux pistes pour toi.','discuss':'','ideas':[{'universe':'livre','title':'Une île','creator':'Victoria Test','reason':'Un huis clos.'},{'universe':'livre','title':'Livre inventé','creator':'Personne','reason':'x'}]}
        else: data={'reply':'Parlons-en sur sa fiche.','discuss':'Le Phare','ideas':[]}
        return j({'candidates':[{'content':{'parts':[{'text':json.dumps(data)}]}}]})
    if p=='/api/books/search': return j({'results':[{'title':'Une île','author':'Victoria Test','year':2019,'pages':300,'posterUrl':'','sourceUrl':'https://s'}]})
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=RACINE+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':844},service_workers='block'); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('https://x.test/**',handle); pg.goto('https://x.test/'); t=lambda:pg.wait_for_timeout(700)
    pg.wait_for_timeout(1500); pg.click('#btn-ai'); t(); assert pg.is_visible('#modal-chat-ai') and pg.is_visible('#works-grid') and pg.inner_text('.ai__hello').strip()=='Que veux-tu découvrir ?'
    pg.screenshot(path=SORTIE+'ia-vide.png')
    pg.fill('#ai-input','Des romans comme ceux de Colleen Hoover'); pg.click('#form-ai [type=submit]'); pg.wait_for_timeout(1200)
    assert pg.locator('#ai-thread .pcard').count()==1 and 'donc écarté : Livre inventé.' in pg.inner_text('#ai-thread')
    pg.screenshot(path=SORTIE+'ia-reponse.png')
    # Toucher la carte d'une proposition de l'IA ouvre sa fiche, avec « Ce qu'il faut savoir ».
    pg.click('#ai-thread .pcard strong'); t(); assert pg.is_visible('#modal-preview') and pg.is_visible('#preview-about .about-card') and pg.is_visible('#preview-actions [data-do=plus]'); pg.screenshot(path=SORTIE+'ia-fiche.png'); pg.keyboard.press('Escape'); t()
    pg.click('#ai-thread >> text=+ À découvrir'); t(); assert added[0]['title']=='Une île' and added[0]['status']=='a_voir'
    pg.fill('#ai-input','Je pensais à la fin du Phare'); pg.click('#form-ai [type=submit]'); pg.wait_for_timeout(1200)
    assert 'secret' not in json.dumps(asked,ensure_ascii=False)
    pg.click('text=En parler sur sa fiche : Le Phare'); t()
    assert not pg.is_visible('#modal-chat-ai')
    assert pg.is_visible('#modal-detail') and pg.input_value('#coach-input')=='Je pensais à la fin du Phare' and pg.is_visible('#coach-input')
    pg.evaluate("document.getElementById('modal-detail').close()"); t(); pg.click('#btn-ai'); t()
    assert 'Colleen Hoover' in pg.inner_text('#ai-thread') and pg.is_visible('[data-refine]'), 'la conversation reste'
    pg.keyboard.press('Escape'); t()
    for largeur in (320,360,390,800):
        pg.set_viewport_size({'width':largeur,'height':844}); t()
        ia=pg.locator('#btn-ai').bounding_box(); plus=pg.locator('#btn-open-add').bounding_box(); menu=pg.locator('.bar').bounding_box()
        films=pg.locator('.bar [data-universe=livre]').bounding_box(); profil=pg.locator('#btn-profile').bounding_box()
        assert abs(plus['x']+plus['width']/2-largeur/2)<2, ('« + » au milieu',largeur,plus)
        assert plus['y']<menu['y'] and ia['x']>menu['x']+menu['width'], 'dépasse, IA à part'
        assert films['x']+films['width']<=plus['x']+1 and profil['x']>=plus['x']+plus['width']-1, ('rien ne se recouvre',largeur,films,plus,profil)
        pg.screenshot(path=SORTIE+f'barre-{largeur}.png')
    pg.set_viewport_size({'width':390,'height':844}); t()
    pg.screenshot(path=SORTIE+'ia-menu.png')
    pg.click('#btn-profile'); t(); assert not pg.is_visible('#btn-page-back') and pg.is_visible('#btn-ai')
    a=pg.locator('#btn-ai').bounding_box(); m=pg.locator('.bar').bounding_box(); assert m['x']+m['width']<=a['x'], 'la barre ne passe pas sous IA'; pg.screenshot(path=SORTIE+'ia-profil.png')
    pg.click('#btn-settings'); t(); assert pg.is_visible('#btn-page-back'); pg.click('#btn-page-back'); t(); assert pg.is_visible('#btn-settings')
    assert not pg.is_visible('#btn-notifications'), 'pas de rappel, pas de cloche'; pg.click('#btn-settings'); pg.click('#btn-reminders'); t(); assert pg.is_visible('#reminders-panel') and pg.is_visible('#btn-page-back'); pg.click('.bar [data-universe=film]'); t(); assert pg.is_visible('#works-grid')
    assert not errs, errs
    print('bouton IA : vérifié'); b.close()
