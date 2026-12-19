from playwright.sync_api import sync_playwright
import base64,pathlib
with sync_playwright() as w:
 b=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 p=b.new_page()
 p.on('pageerror',lambda e:print('ERROR',e))
 p.add_script_tag(path='/tmp/f21.js')
 for i in [0,1]:
  out=p.evaluate('i=>makeFaces(i)',i)
  for k,data in out.items():pathlib.Path('/tmp/npc'+str(i)+k+'.png').write_bytes(base64.b64decode(data.split(',')[1]))
  print(i,len(out))
 b.close()
