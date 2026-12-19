from playwright.sync_api import sync_playwright
import sys,base64,pathlib
with sync_playwright() as w:
 b=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 for size in map(int,sys.argv[2:]):
  for k in ['interior','exterior']:
   p=b.new_page()
   def route(r):
    path=r.request.url.split('test.local/')[1]
    if not path:r.fulfill(body='<html></html>',content_type='text/html')
    else:r.fulfill(path='public/'+path)
   p.route('**/*',route);p.goto('http://test.local/');p.add_script_tag(path='/tmp/scene.js')
   data=p.evaluate('()=>renderTest("%s",%s)'%(k,size))
   pathlib.Path('/tmp/'+sys.argv[1]+k+str(size)+'.png').write_bytes(base64.b64decode(data.split(',')[1]));print(k,size);p.close()
 b.close()
