import json,urllib.request,datetime,os
BASE='https://188968986-cmyk.github.io/'
PATHS=['','pixel-play/','pixel-play/wallpapers.html','pixel-play/stickers.html','pixel-play/purchase.html','pixel-play/download.html','pixel-play/assets/previews/wallpaper-001.jpg','pixel-play/assets/downloads/wallpaper-001.zip','pixel-play/assets/stickers/1F600.png','pixel-play/assets/downloads/stickers-001.zip']
report={'checked_at':datetime.datetime.utcnow().isoformat()+'Z','results':[]}
for path in PATHS:
 try:
  req=urllib.request.Request(BASE+path,method='HEAD',headers={'User-Agent':'PixelPlayHealthCheck'})
  with urllib.request.urlopen(req,timeout=20) as response:
   report['results'].append({'path':path,'status':response.status,'ok':response.status==200})
 except Exception as exc:
  report['results'].append({'path':path,'ok':False,'error':str(exc)})
report['ok']=all(x['ok'] for x in report['results'])
os.makedirs(os.path.dirname(__file__),exist_ok=True)
with open(os.path.join(os.path.dirname(__file__),'health-report.json'),'w') as f: json.dump(report,f,indent=2)
print(json.dumps(report))
