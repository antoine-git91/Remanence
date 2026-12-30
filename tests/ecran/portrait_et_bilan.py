# Onglets Portrait et Bilan, signal « portrait prêt », dates en mois et année, question en sélection multiple.
import json,mimetypes
from playwright.sync_api import sync_playwright
root=RACINE
G=['Roman','Aventure','Policier','Science-fiction','Fantastique','Histoire','Essai']
def w(i,u,title,g,month,rating,who,status='termine'):
    return dict(id=str(i),universe=u,title=title,status=status,progress=300,total=300 if u=='livre' else 120,data_json=json.dumps({'genre':g,'rating':rating,'creators':{('author' if u=='livre' else 'director'):who},'finishedAt':month}),updated_at='2026-12-01 10:00:00',created_at='2026-01-01 10:00:00')
months=['2026-02','2026-03','2026-03-14','2026-05','2026-06','2026-06','2026-08','2026-10','2026-10','2026-12-20','2025','','2026-11']
works=[w(i,'livre',f'Livre {i+1}',G[[0,0,0,1,1,2,2,3,4,5,6,0,1][i]],months[i],3+i%3,['Alexandre Dumas','Mary Shelley','Jules Verne'][i%3]) for i in range(13)]
works+=[w(100+i,'film',f'Film {i+1}',G[[3,3,3,1,2,0,3,1][i]],months[i+2],3+i%3,['Denis Villeneuve','Agnès Varda'][i%2]) for i in range(8)]
works+=[w(200+i,'livre',f'En cours {i+1}','Roman','',0,'Victor Hugo','en_cours') for i in range(2)]
notes=[dict(id=f'n{i}',work_id=str(i),title=f'Livre {i+1}',universe='livre',content="Une impression assez développée pour compter dans le portrait, avec ce que ce personnage m'a laissé après la lecture.",private=0,created_at='2026-12-01 10:00:00') for i in range(11)]
settings={'cheer':'sobre','coach':'complice','recap':'jamais','ai_notice':'oui','tour':'oui','portrait_signal':'non'}
posted=[]
def handle(route):
    r=route.request; p=r.url.split('https://x.test')[1].split('?')[0]
    j=lambda d:route.fulfill(body=json.dumps(d),content_type='application/json')
    if r.method!='GET' and p.startswith('/api/'):
        posted.append((p,r.post_data))
        if p=='/api/settings': d=json.loads(r.post_data); settings[d['key']]=d['value']
        return j({})
    if p=='/api/works': return j(works)
    if p=='/api/reflections': return j(notes)
    if p=='/api/me': return j({'name':'antoine','owner':True})
    if p=='/api/settings': return j(settings)
    if p in('/api/recap','/api/persona'): return j({})
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':844}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m:m.type=='error' and errs.append(m.text))
    pg.route('https://x.test/**',handle); pg.goto('https://x.test/'); pg.wait_for_timeout(2200)
    assert pg.is_visible('#portrait-banner') and settings['portrait_signal']=='oui'
    pg.screenshot(path=SORTIE+'portrait_bandeau.png')
    pg.click('#portrait-see'); pg.wait_for_timeout(700)
    pg.click('[data-panel=profil-portrait] [data-seg=livre]')
    pg.screenshot(path=SORTIE+'portrait_portrait.png',full_page=True)
    pg.click('.genre summary >> nth=0'); assert pg.locator('.genre[open] .entry').count()==4
    pg.click('[data-profile=bilan]'); pg.screenshot(path=SORTIE+'portrait_bilan_livres.png',full_page=True)
    pg.click('[data-panel=profil-bilan] .months__col[data-month="2026-03"]'); assert pg.locator('.months__detail .entry').all_inner_texts()==['Livre 2','Livre 3']
    pg.click('[data-panel=profil-bilan] [data-seg=film]'); pg.screenshot(path=SORTIE+'portrait_bilan_films.png',full_page=True)
    assert pg.evaluate('document.documentElement.scrollWidth')<=390
    # Fiche : date en mois et année
    pg.click('[data-panel=profil-bilan] .months__col[data-month="2026-05"]'); pg.click('.months__detail .entry >> nth=0'); pg.wait_for_timeout(400)
    assert 'Terminé en : mai 2026' in pg.inner_text('dialog[open]')
    assert pg.evaluate("!document.querySelector('[data-panel=profil-bilan]').classList.contains('hidden')"), 'la fiche ne masque pas le bilan'
    pg.click('#btn-edit-work'); pg.wait_for_timeout(300); assert pg.input_value('#work-finished')=='2026-05' and pg.input_value('#finished-month')=='05'
    pg.locator('#finished-year').scroll_into_view_if_needed(); pg.screenshot(path=SORTIE+'portrait_date.png')
    pg.select_option('#finished-month',''); assert pg.input_value('#work-finished')=='2026'
    pg.evaluate("document.getElementById('form-add-work').reset()"); assert pg.input_value('#work-finished')==''
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    # Sélection multiple
    pg.goto('https://x.test/'); pg.wait_for_timeout(2000)
    assert not pg.is_visible('#portrait-banner') and 'portrait' in pg.locator('#reminders-panel').text_content().lower()
    pg.locator('.tabs >> text=Livres').first.click(); pg.wait_for_timeout(300); pg.locator('button:has-text("En cours"):visible').first.click(); pg.wait_for_timeout(400)
    pg.screenshot(path=SORTIE+'portrait_liste.png')
    card=pg.locator(':text-is("En cours 1"):visible, :text-is("En cours 2"):visible').first
    card.scroll_into_view_if_needed(); card=card.bounding_box()
    pg.mouse.move(card['x']+10,card['y']+5); pg.mouse.down(); pg.wait_for_timeout(900); pg.mouse.up(); pg.wait_for_timeout(300)
    pg.select_option('#selection-status','termine'); pg.wait_for_timeout(300); assert pg.is_visible('#modal-when')
    pg.screenshot(path=SORTIE+'portrait_question.png')
    pg.click('#modal-when button[value=today]'); pg.wait_for_timeout(700)
    envoi=[json.loads(d) for p,d in posted if p.startswith('/api/works')][0]
    assert envoi['status']=='termine' and 'finishedAt' not in envoi
    assert not errs, errs
