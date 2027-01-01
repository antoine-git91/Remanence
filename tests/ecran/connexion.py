# La connexion dans un vrai navigateur, face au vrai worker : page, erreur, cookie, déconnexion.
import os, subprocess, tempfile
from playwright.sync_api import sync_playwright
dossier=tempfile.mkdtemp(); cle=dossier+'/cle.pem'; cert=dossier+'/cert.pem'
subprocess.run(['openssl','req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=localhost','-keyout',cle,'-out',cert],check=True,capture_output=True)
serveur=subprocess.Popen(['node','_serveur.mjs',RACINE,cle,cert],stdout=subprocess.PIPE,text=True)
try:
    url=f'https://localhost:{int(serveur.stdout.readline())}'
    with sync_playwright() as pw:
        b=pw.chromium.launch(); cx=b.new_context(viewport={'width':390,'height':844},ignore_https_errors=True); pg=cx.new_page(); errs=[]; bloque=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.on('console',lambda m:'Content Security Policy' in m.text and bloque.append(m.text))
        t=lambda:pg.wait_for_timeout(700)
        def attendre(expression):
            # wait_for_function passe par eval, que la politique de la page de connexion interdit.
            for _ in range(100):
                if pg.evaluate(expression): return
                pg.wait_for_timeout(100)
            raise AssertionError('jamais vrai : '+expression)
        pg.goto(url+'/?coach=w1'); t()
        assert pg.url==url+'/login?coach=w1', pg.url
        attendre("document.querySelectorAll('#logo polygon').length>=4")
        # Les réglages de style arrivent avant la connexion, malgré la règle de sécurité de la page.
        attendre("getComputedStyle(document.body).backgroundColor === 'rgb(15, 17, 21)'")
        assert pg.evaluate("getComputedStyle(document.querySelector('#logo polygon')).fill")=='rgb(240, 160, 75)'
        pg.screenshot(path=SORTIE+'connexion.png')
        pg.fill('#login-name','Antoine'); pg.fill('#login-password','faux'); pg.click('button[type=submit]'); attendre("document.querySelector('#login-error').textContent")
        assert pg.inner_text('#login-error')=='Identifiant ou mot de passe incorrect' and 'faux' not in pg.url
        pg.check('#login-show'); assert pg.get_attribute('#login-password','type')=='text'
        pg.fill('#login-password','mot-de-passe-de-test'); pg.click('button[type=submit]')
        # Première ouverture : la bienvenue et la visite proposée passent avant la discussion.
        pg.wait_for_selector('#modal-welcome[open]'); pg.click('#welcome-ok'); pg.wait_for_selector('#modal-offer[open]'); pg.click('#offer-later'); pg.wait_for_selector('#modal-detail[open]'); attendre("document.querySelector('#detail-title').textContent")
        assert pg.inner_text('#detail-title')=='Dune', 'la notification doit mener à la discussion'
        c=cx.cookies()[0]; assert c['name']=='__Host-remanence' and c['httpOnly'] and c['secure'] and c['sameSite']=='Lax'
        assert pg.evaluate('document.cookie')=='', 'cookie lisible par un script'
        # Les nouveautés ont leur propre test : notées lues, elles ne couvrent pas la suite.
        assert pg.evaluate("fetch('/api/settings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key:'news_seen',value:'2.7'})}).then(r=>r.status)")==200
        pg.evaluate("document.getElementById('modal-detail').close()"); t()
        attendre("document.querySelector('#page-title').textContent.length>0")
        pg.screenshot(path=SORTIE+'connecte.png')
        pg.evaluate("fetch('/api/reflections',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({workId:'w1',content:'Le pouvoir use ceux qui le veulent le moins.'})})")
        pg.click('.tabs__btn[data-universe=livre]'); pg.click('#btn-profile'); pg.click('#btn-journal'); pg.wait_for_selector('.entry__open'); t()
        ligne=pg.eval_on_selector_all('.subtabs__btn','l=>new Set(l.map(e=>e.offsetTop)).size'); assert ligne==1, ('onglets sur une ligne',ligne)
        pg.screenshot(path=SORTIE+'reflexions.png')
        pg.click('.entry'); pg.wait_for_selector('#modal-detail[open]'); pg.evaluate("document.getElementById('modal-detail').close()"); t()
        pg.click('.tabs__btn[data-universe=film]'); t()
        # Une écriture depuis l'app passe (l'origine est la bonne).
        assert pg.evaluate("fetch('/api/settings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key:'cheer',value:'sobre'})}).then(r=>r.status)")==200
        # Déconnexion depuis le profil : refuser la confirmation ne change rien.
        pg.click('#btn-profile'); t(); assert pg.inner_text('.account-bar strong').lower()=='antoine'
        pg.click('#btn-settings'); t()
        pg.click('#btn-logout'); pg.click('#modal-confirm [value=""]'); t()
        assert pg.url==url+'/' and cx.cookies()
        pg.click('#btn-logout'); pg.click('#modal-confirm [value=yes]'); pg.wait_for_url(url+'/login'); t()
        assert not cx.cookies()
        pg.fill('#login-name','Antoine'); pg.fill('#login-password','mot-de-passe-de-test'); pg.click('button[type=submit]'); pg.wait_for_url(url+'/'); t()
        # Déconnexion depuis le profil.
        pg.click('#btn-profile'); t(); pg.click('#btn-settings'); t(); pg.click('#btn-logout'); pg.click('#modal-confirm [value=yes]'); pg.wait_for_url(url+'/login'); t()
        assert not cx.cookies()
        pg.go_back(); t(); assert pg.evaluate("fetch('/api/works').then(r=>r.status)")==401
        # Session perdue pendant que l'app est ouverte : retour à la connexion.
        pg.goto(url+'/login'); pg.fill('#login-name','antoine'); pg.fill('#login-password','mot-de-passe-de-test'); pg.click('button[type=submit]'); pg.wait_for_url(url+'/'); t()
        cx.clear_cookies(); pg.evaluate("void fetch('/api/works')"); pg.wait_for_url(url+'/login')
        assert not errs and not bloque, (errs, bloque)
        print('connexion à l\'écran : vérifiée'); b.close()
finally:
    serveur.kill()
