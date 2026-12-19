import json,sys,time,os
from pathlib import Path
from playwright.sync_api import sync_playwright
port,label,seconds=sys.argv[1:]; out=Path('docs/master-integration')
with sync_playwright() as w:
 b=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 p=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
 c=p.context.new_cdp_session(p); errors=[]; nav=[]; p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('framenavigated',lambda f:nav.append(f.url) if f==p.main_frame else None)
 results={}
 for phase in ['cold','warm']:
  t=time.monotonic();p.goto('http://127.0.0.1:'+port);p.locator('canvas').first.wait_for(timeout=60000)
  p.get_by_text('Memulihkan sesi terakhir...',exact=True).wait_for(state='hidden',timeout=60000)
  results[phase]=round(time.monotonic()-t,2)
 p.get_by_role('button',name='Pakaian',exact=True).first.click(timeout=60000)
 p.get_by_text('Katalog Utama & Manajemen',exact=False).first.click(timeout=60000)
 p.screenshot(path=str(out/(label+'.png')),timeout=90000)
 p.evaluate('window.originalPreview=document.querySelector("canvas")')
 start=time.monotonic(); samples=[]
 while True:
  p.evaluate('''() => { for(const e of document.querySelectorAll('*')) if(e.clientHeight>0 && e.scrollHeight-e.clientHeight>40 && ['auto','scroll'].includes(getComputedStyle(e).overflowY)) e.scrollTop=e.scrollTop>0?0:e.scrollHeight }''')
  p.wait_for_timeout(700)
  assert p.evaluate('window.originalPreview===document.querySelector("canvas")')
  if len(samples)==0 or time.monotonic()-start>=int(seconds) or time.monotonic()-start-samples[-1][0]>60:
   samples.append([round(time.monotonic()-start,1),c.send('Runtime.getHeapUsage')['usedSize']])
   (out/(label+'.json')).write_text(json.dumps(dict(results,samples=samples,errors=errors,navigations=nav),indent=2))
  if time.monotonic()-start>=int(seconds):break
 b.close()
