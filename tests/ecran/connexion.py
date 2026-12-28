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
        pg.goto(url+'/?coach=w1'); t()
        assert pg.url==url+'/login?coach=w1', pg.url
        assert pg.evaluate("document.querySelector('h1 img').naturalWidth")>0, 'logo absent'
        pg.screenshot(path=SORTIE+'connexion.png')
        pg.fill('#login-name','Antoine'); pg.fill('#login-password','faux'); pg.click('button[type=submit]'); t()
        assert pg.inner_text('#login-error')=='Identifiant ou mot de passe incorrect' and 'faux' not in pg.url
        pg.check('#login-show'); assert pg.get_attribute('#login-password','type')=='text'
        pg.fill('#login-password','mot-de-passe-de-test'); pg.click('button[type=submit]'); pg.wait_for_selector('#modal-detail[open]'); t()
        assert pg.inner_text('#detail-title')=='Dune', 'la notification doit mener à la discussion'
        c=cx.cookies()[0]; assert c['name']=='__Host-remanence' and c['httpOnly'] and c['secure'] and c['sameSite']=='Lax'
        assert pg.evaluate('document.cookie')=='', 'cookie lisible par un script'
        pg.click('#modal-detail [value=cancel]'); t()
        assert pg.evaluate("document.querySelector('.logo img').naturalWidth")>0
        pg.screenshot(path=SORTIE+'connecte.png')
        # Une écriture depuis l'app passe (l'origine est la bonne).
        assert pg.evaluate("fetch('/api/settings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key:'cheer',value:'sobre'})}).then(r=>r.status)")==200
        # Déconnexion depuis le profil.
        pg.click('#btn-profile'); t(); pg.click('[data-profile=reglages]'); t(); pg.click('#btn-logout'); pg.wait_for_url(url+'/login'); t()
        assert not cx.cookies()
        pg.go_back(); t(); assert pg.evaluate("fetch('/api/works').then(r=>r.status)")==401
        # Session perdue pendant que l'app est ouverte : retour à la connexion.
        pg.goto(url+'/login'); pg.fill('#login-name','antoine'); pg.fill('#login-password','mot-de-passe-de-test'); pg.click('button[type=submit]'); pg.wait_for_url(url+'/'); t()
        cx.clear_cookies(); pg.click('.tabs__btn[data-universe=livre]'); pg.click('.card'); pg.wait_for_url(url+'/login')
        assert not errs and not bloque, (errs, bloque)
        print('connexion à l\'écran : vérifiée'); b.close()
finally:
    serveur.kill()
