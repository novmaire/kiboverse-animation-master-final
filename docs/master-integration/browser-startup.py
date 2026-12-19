from playwright.sync_api import sync_playwright
import time,json
from pathlib import Path
data=[]
with sync_playwright() as w:
 b=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 for attempt in range(3):
  for port in [3104,3102]:
   p=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
   for stage in ['cold','warm']:
    start=time.monotonic()
    p.goto('http://127.0.0.1:'+str(port)+'/',wait_until='domcontentloaded')
    p.locator('canvas').first.wait_for(timeout=60000)
    first=time.monotonic()-start
    p.get_by_text('Memulihkan sesi terakhir...',exact=True).wait_for(state='hidden',timeout=60000)
    p.get_by_text('Pratinjau sementara',exact=False).wait_for(state='hidden',timeout=60000)
    p.get_by_text('Memuat studio 3D...',exact=True).wait_for(state='hidden',timeout=60000)
    data.append(dict(attempt=attempt+1,port=port,stage=stage,canvas=round(first,2),restored=round(time.monotonic()-start,2)))
    print(data[-1],flush=True)
    Path('docs/master-integration/startup-repeat.json').write_text(json.dumps(data,indent=2)+'\n')
   p.close()
 b.close()
