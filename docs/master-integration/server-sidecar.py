import base64,json,pathlib,urllib.request
home='http://127.0.0.1:3103'
source=pathlib.Path('public/assets/catalog/face/npc_male/netral.png')
item={'id':'qa-sidecar','category':'clothing','name':'QA temporary sidecar','schemaVersion':1,'assetRefs':['qa-png']}
bin={'assetId':'qa-png','fileName':'texture.png','mimeType':'image/png','dataBase64':base64.b64encode(source.read_bytes()).decode()}
req=urllib.request.Request(home+'/api/permanent-library/save',data=json.dumps({'item':item,'binaries':[bin]}).encode(),headers={'Content-Type':'application/json'})
result=json.load(urllib.request.urlopen(req))
assert result['isPermanentSource'],result
def entry():
 return next(e for e in json.load(urllib.request.urlopen(home+'/api/permanent-library/list'))['items'] if e['id']==item['id'])
assert entry()['assetIntegrity']['verified']
disk=pathlib.Path('public'+entry()['assetUrlMap']['qa-png']['url'])
buf=disk.read_bytes()
disk.write_bytes(bytes([buf[0]^1])+buf[1:])
assert not entry()['assetIntegrity']['verified']
print('PNG sidecar saved in scratch and validated by SHA-256. Same-size corruption rejected.')
