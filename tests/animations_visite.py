#!/usr/bin/env python3
"""Refait les images de la visite guidée, avec des données inventées et une IA simulée.

Pour chaque écran : public/img/visite-<nom>-anime.webp (le geste, en boucle) et visite-<nom>.webp
(sa dernière image, montrée pendant le chargement ou si l'appareil demande moins d'animations).
Usage : python3 tests/animations_visite.py [nom…]. À relancer quand un de ces écrans change.
"""
import datetime, io, json, mimetypes, sys
from pathlib import Path
from urllib.parse import quote, unquote
from PIL import Image
from playwright.sync_api import sync_playwright

RACINE = Path(__file__).resolve().parent.parent / "public"


def couverture(titre, couleur):
    lignes = "".join(f'<text x="100" y="{120 + 26 * n}" text-anchor="middle" font-family="serif" font-size="21" fill="#fff">{mot}</text>' for n, mot in enumerate(titre.split()))
    return "data:image/svg+xml," + quote(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300"><rect width="200" height="300" fill="{couleur}"/>{lignes}</svg>')


def oeuvre(i, titre, statut, page, total, auteur, annee, genre, couleur):
    meta = {"creators": {"author": [auteur]}, "year": annee, "genre": genre, "publisher": "Folio"}
    return dict(id=i, universe="livre", title=titre, status=statut, progress=page, total=total,
                data_json=json.dumps(meta), poster_url=couverture(titre, couleur))


W,H=390,665; now=datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M:%S')
T="La patience de Dantès m'impressionne plus que sa vengeance."
COL={"Le Comte de Monte-Cristo":("#294a63","Alexandre Dumas",1844,1200),"Le Vieil Homme et la mer":("#2f5d6b","Ernest Hemingway",1952,150),"Frankenstein":("#3d5a45","Mary Shelley",1818,280),"Des souris et des hommes":("#6b4a35","John Steinbeck",1937,180)}
WHY={"Le Vieil Homme et la mer":"Un vieux pêcheur tient bon, seul, face à bien plus fort que lui. Une autre façon de regarder la patience.","Frankenstein":"Ici, c'est le rejet qui fait naître la colère. De quoi comparer avec Dantès.","Des souris et des hommes":"Deux amis s'accrochent à un projet pour tenir. Court, et très humain."}
S={}
def ow(t,st,pg=0): c,a,y,n=COL[t]; w=oeuvre("1",t,st,pg,n,a,y,"Aventure",c); w["updated_at"]=now; return w
def book(t): c,a,y,n=COL[t]; return dict(title=t,author=a,publisher="Folio",year=str(y),pages=n,synopsis="Trahi et emprisonné à tort, Edmond Dantès prépare son retour." if "Monte" in t else "",sourceUrl="",posterUrl=couverture(t,c),source="BnF")
def rep(route):
    r=route.request; u=r.url.split("https://x.test")[1]; p=u.split("?")[0]
    j=lambda d: route.fulfill(body=json.dumps(d),content_type="application/json")
    post=r.method=="POST"
    if p=="/api/reflections":
        if post: S["notes"].append(dict(id="n",work_id="1",title="Le Comte de Monte-Cristo",universe="livre",private=0,created_at=now,content=r.post_data_json["content"])); return j({"ok":True})
        return j(S["notes"])
    if p=="/api/works":
        if post:
            x=r.post_data_json
            if x.get("id"): S["works"][0]["progress"]=x.get("progress",340)
            else: w=ow(x["title"],x["status"]); w["id"]="1" if not S["works"] else "9"; S["works"].append(w)
            return j({"ok":True,"id":x.get("id") or S["works"][-1]["id"]})
        return j(S["works"])
    if p=="/api/books/search":
        q=unquote(u.replace("+"," ")); return j({"results":[book(t) for t in COL if t in q or ("Comte" in q and "Monte" in t)]})
    if p=="/api/books/cover": return j({"url":""})
    if p=="/api/coach":
        if post: x=r.post_data_json; S["msg"].append(dict(id=str(len(S["msg"])),role=x.get("role","user"),content=x.get("content",""))); return j({"ok":True})
        return j(S["msg"])
    if p=="/api/gemini":
        q=r.post_data_json["contents"][-1]["parts"][0].get("text","")
        txt=json.dumps([dict(title=t,originalTitle="",creator=COL[t][1],year=str(COL[t][2]),reason=WHY[t],source="Le Comte de Monte-Cristo",quote=T) for t in WHY]) if "Propose 6" in q else "Pourtant, toute cette patience sert un seul but. Est-ce vraiment de la sagesse, ou déjà une forme de vengeance ?"
        S["attente"]=lambda: j({"candidates":[{"content":{"parts":[{"text":txt}]},"finishReason":"STOP"}]}); return
    if p=="/api/settings": return j({"news_seen":"99.0","ai_notice":"oui","tour":"oui","welcome":"oui","recap":"jamais","revisit":"non","portrait_signal":"off","quiz":"oui","quiz_banner":"non","cheer":"aucun"})
    if p=="/api/me": return j({"name":"lectrice","owner":False})
    if p.startswith("/api/"): return j([])
    f="/index.html" if p=="/" else p
    route.fulfill(path=str(RACINE)+f,content_type=mimetypes.guess_type(f)[0])
CSS=".toast,.cheer{display:none!important}#doigt{position:fixed;inset:auto;margin:0;padding:0;width:52px;height:52px;border-radius:50%;border:3px solid #fff;background:rgba(255,255,255,.4);box-shadow:0 0 0 2px rgba(0,0,0,.35);pointer-events:none}"
class Film:
    def __init__(s,b,works,notes=()):
        S.update(works=works,notes=list(notes),msg=[]); s.fr=[]; s.du=[]
        s.pg=b.new_page(viewport={"width":W,"height":H},device_scale_factor=1.5,service_workers="block"); s.pg.on("pageerror",lambda e:print("ERR",e)); s.pg.route("https://x.test/**",rep)
        s.pg.goto("https://x.test/"); s.pg.wait_for_timeout(3200); s.pg.add_style_tag(content=CSS); s.pg.click(".tabs__btn[data-universe=livre]"); s.pg.wait_for_timeout(900)
    def f(s,ms):
        im=Image.open(io.BytesIO(s.pg.screenshot())).convert("RGB")
        if s.fr and im.tobytes()==s.fr[-1].tobytes(): s.du[-1]+=ms
        else: s.fr.append(im); s.du.append(ms)
    def tap(s,sel,after=700):
        l=s.pg.locator(sel).first; l.scroll_into_view_if_needed(); q=l.bounding_box(); x,y=q['x']+min(q['width']/2,150),q['y']+q['height']/2
        for k,ms in ((1.5,130),(1.15,130),(.9,520)):
            s.pg.evaluate("""([x,y,s])=>{let d=document.getElementById('doigt');if(!d){d=document.createElement('div');d.id='doigt';d.popover='manual';document.body.append(d);d.showPopover()}d.style.left=x-29+'px';d.style.top=y-29+'px';d.style.transform=`scale(${s})`}""",[x,y,k]); s.f(ms)
        s.pg.evaluate("document.getElementById('doigt').remove()"); l.click(); s.pg.wait_for_timeout(after)
    def write(s,sel,t,ms=150,step=4):
        s.pg.locator(sel).focus()
        for i in range(step,len(t)+step,step): s.pg.fill(sel,t[:i]); s.f(ms)
def ajouter(b):
    v=Film(b,[]); v.f(1300); v.tap("#btn-open-add"); v.f(700); v.write("#search-q","Le Comte de Monte-Cristo",130); v.f(600); v.tap("#btn-search",900); v.f(1100)
    v.tap("#search-results li",900); v.f(900); v.tap("[data-status-pick=en_cours]",400); v.f(700); v.tap("#form-add-work [type=submit]",1600); v.f(3000); return v
def suivre(b):
    v=Film(b,[ow("Le Comte de Monte-Cristo","en_cours",312)]); v.pg.click(".card"); v.pg.wait_for_timeout(1200); v.f(1300); v.tap("#quick-progress",100); v.pg.fill("#quick-progress",""); v.f(150)
    for x in ("3","34","340"): v.pg.fill("#quick-progress",x); v.f(260)
    v.f(600); v.tap("#quick-submit"); v.f(1100); v.tap("#btn-open-notes"); v.f(900); v.write("#reflection-content",T); v.f(900); v.tap("#form-reflection [type=submit]",900); v.pg.evaluate("document.activeElement.blur()"); v.f(3200); return v
NOTE=dict(id="n",work_id="1",title="Le Comte de Monte-Cristo",universe="livre",private=0,created_at=now,content=T)
def coach(b):
    v=Film(b,[ow("Le Comte de Monte-Cristo","en_cours",340)],[NOTE]); v.pg.click(".card"); v.pg.wait_for_timeout(900); v.pg.click("#btn-open-notes"); v.pg.wait_for_timeout(900); v.f(1400)
    v.tap('[aria-label="Débattre avec le coach"]',350)
    v.pg.wait_for_timeout(500); v.f(1200)
    for _ in range(6): v.pg.wait_for_timeout(200); v.f(230)
    S.pop("attente")(); v.pg.wait_for_function("document.getElementById('coach-messages').innerText.includes('sagesse')")
    v.pg.wait_for_timeout(900); v.f(4200); return v
def proposer(b):
    v=Film(b,[ow("Le Comte de Monte-Cristo","en_cours",340)],[NOTE]); v.f(900); v.tap("[data-view=a_voir]",900); v.f(900); v.tap("#btn-reco",400); v.pg.wait_for_timeout(500)
    for _ in range(7): v.pg.wait_for_timeout(120); v.f(230)
    S.pop("attente")(); v.pg.wait_for_selector("#reco-list li:nth-child(3)"); v.pg.wait_for_timeout(600); v.f(3000)
    v.tap("#reco-list [data-act=add]",250); v.f(500); v.pg.wait_for_timeout(1500); v.f(2600); return v
NOMS = {"ajouter": ajouter, "suivre": suivre, "coach": coach, "proposer": proposer}
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for nom in sys.argv[1:] or NOMS:
        v = NOMS[nom](b); v.pg.close()
        v.fr[-1].save(RACINE / "img" / f"visite-{nom}.webp", quality=80, method=6)
        fichier = RACINE / "img" / f"visite-{nom}-anime.webp"
        v.fr[0].save(fichier, save_all=True, append_images=v.fr[1:], duration=v.du, loop=0, quality=60, method=6, allow_mixed=True, minimize_size=True)
        print(nom, f"{sum(v.du) / 1000:.0f} s,", fichier.stat().st_size // 1024, "Ko")
    b.close()
