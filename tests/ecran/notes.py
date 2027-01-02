# Étoiles de l'invitation de fin : le clic sur le dessin compte, et elles disparaissent si la note existe.
exec(open(ICI+'/_photo.py').read().split("sent=[]")[0])
db=[w('1','livre','Dune','en_cours'), w('2','livre','Ubik','en_cours',{'rating':4})]
def handle(route):
    r=route.request; u=r.url.split('https://x.test')[1]; p=u.split('?')[0]
    j=lambda d:route.fulfill(body=json.dumps(d),content_type='application/json')
    if p=='/api/works':
        if r.method=='POST':
            x=r.post_data_json
            db[:]=[dict(d,status=x['status'],data_json=json.dumps(x)) if d['id']==x['id'] else d for d in db]
            return j({'ok':True,'id':x['id']})
        return j(db)
    if p.startswith('/api/'): return j([])
    f='/index.html' if p=='/' else p
    route.fulfill(path=RACINE+f,content_type=mimetypes.guess_type(f)[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':760}); pg.route('https://x.test/**',handle); pg.goto('https://x.test/'); pg.click('[data-universe=livre]')
    def finir(titre):
        pg.click('[data-view=en_cours]'); pg.locator('.card',has_text=titre).click(); pg.click('[data-quick-status=termine]'); pg.click('#form-quick-progress [type=submit]'); pg.wait_for_selector('#finish-banner:not(.hidden)')
    finir('Dune')
    assert pg.is_visible('#finish-stars')
    pg.locator('#finish-stars button[data-rating="3"] svg').click(); pg.wait_for_timeout(600)
    assert json.loads(next(d for d in db if d['id']=='1')['data_json'])['rating']==3, 'note non enregistrée'
    assert pg.locator('#finish-stars button.on').count()==3
    pg.click('#finish-close'); finir('Ubik')
    assert not pg.is_visible('#finish-stars'), 'étoiles affichées malgré la note'
    # La note du formulaire est au second temps de l'ajout, pour « Terminé » seulement.
    pg.click('#finish-close'); pg.click('[data-view=en_cours]'); pg.click('#btn-open-add'); pg.click('#btn-add-manual')
    pg.click('[data-status-pick=a_voir]'); assert not pg.is_visible('#modal-add .starpick')
    pg.click('[data-status-pick=termine]'); pg.fill('#work-title','Silo'); pg.click('#form-add-work [type=submit]'); assert pg.is_visible('#modal-add .starpick')
    print('notes : vérifiées'); b.close()
