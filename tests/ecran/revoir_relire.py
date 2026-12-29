# La fenêtre « Et si tu y revenais ? » à l'ouverture, puis « Ajouter à relire ».
import json,mimetypes,re
from playwright.sync_api import sync_playwright
root=RACINE
def w(i,title,data,universe='livre'):
    return dict(id=i,universe=universe,title=title,status='termine',progress=300,total=300,data_json=json.dumps(data),updated_at='2026-10-01 10:00:00')
works=[w(f'w{i}',f'Titre {i}',{'finishedAt':'2026-09','rating':4}) for i in range(1,10)]+[w('w0','Les Heures grises',{'finishedAt':'2026-11','rating':5})]+[w('vieux','La Maison du quai',{'finishedAt':'2025-03','rating':5},'film')]
long="Une impression assez développée pour compter : ce fils qui n'ose rien demander à son père m'a serré le cœur, et je l'ai gardé longtemps avec moi après la fin. "
textes={'vieux':("Le silence entre le père et sa fille dit plus que les dialogues. La dernière scène sur le ponton m'est restée, avec cette lumière du soir et personne qui ose parler le premier. J'aurais voulu qu'il la retienne.",'2025-03-12 20:00:00'),
    'w0':("Ce fils qui n'ose rien demander à son père m'a serré le cœur.",'2026-12-20 20:00:00')}
notes=[dict(id=f'n{i}',work_id=x['id'],content=textes.get(x['id'],(long,'2026-10-01 10:00:00'))[0],private=0,created_at=textes.get(x['id'],(long,'2026-10-01 10:00:00'))[1],title=x['title']) for i,x in enumerate(works)]
posted=[]
def handle(route):
    r=route.request; p=r.url.split('https://x.test')[1].split('?')[0]
    j=lambda d:route.fulfill(body=json.dumps(d),content_type='application/json')
    if p=='/api/gemini':
        prompt=json.loads(r.post_data)['contents'][0]['parts'][0]['text']
        old=re.search(r'"ref":"(a[\d-]+)"',prompt)[1]; recent=re.search(r'"ref":"(b[\d-]+)","titre":"Les Heures grises"',prompt)[1]
        return j({'candidates':[{'content':{'parts':[{'text':json.dumps({'old':old,'recent':recent,'link':'La place du père revient dans les deux.'})}]}}]})
    if r.method!='GET' and p.startswith('/api/'): posted.append((p,json.loads(r.post_data))); return j({})
    if p=='/api/works': return j(works)
    if p=='/api/reflections': return j(notes)
    if p=='/api/settings': return j({'ai_notice':'oui','tour':'oui','recap':'jamais','revisit':'oui','portrait_signal':'off'})
    if p in ('/api/revisit','/api/persona'): return j({})
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=root+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':800}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.route('https://x.test/**',handle); pg.goto('https://x.test/')
    pg.wait_for_selector('#modal-revisit[open]',timeout=8000); pg.wait_for_timeout(600)
    text=pg.inner_text('#modal-revisit')
    assert 'La Maison du quai' in text and 'La place du père' in text and 'Ajouter à revoir' in text
    assert pg.locator('.revisit__quote button:visible').count()>=1, 'la longue impression se déplie'
    pg.screenshot(path=SORTIE+'revoir.png')
    pg.click('[data-again]'); pg.wait_for_timeout(500)
    envoi=[d for p,d in posted if p=='/api/works'][0]
    assert envoi['status']=='a_voir' and envoi['history']==[{'finishedAt':'2025-03','rating':5}] and envoi['rating']==0
    memoire=[d for p,d in posted if p=='/api/revisit'][-1]; assert memoire['last'] and 'vieux' in memoire['snoozed']
    assert not errs, errs
    print('revoir et relire : fenêtre vérifiée'); b.close()
