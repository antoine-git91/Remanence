import json,mimetypes
from playwright.sync_api import sync_playwright
root=RACINE
def w(i,u,t,s,m={}): return dict(id=i,universe=u,title=t,status=s,progress=3,total=300,data_json=json.dumps(m),updated_at='2026-12-01 10:00:00')
db=[w('1','livre','Dune','termine',{'creators':{'author':'Frank Herbert'}}),w('2','livre','Ubik','termine'),w('3','film','Arrival','en_cours',{'creators':{'director':'Denis Villeneuve'}})]
