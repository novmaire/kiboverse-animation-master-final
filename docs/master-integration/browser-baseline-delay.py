import time,json
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as w:
 b=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 p=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
 def stall(route):
  route.request.frame.page.wait_for_timeout(16000)
  route.continue_()
 p.route('**/api/permanent-library/list',stall)
 t=time.monotonic()
 p.goto('http://127.0.0.1:3104/',wait_until='domcontentloaded')
 p.locator('canvas').first.wait_for(timeout=60000)
 data={'first_canvas_seconds':round(time.monotonic()-t,2),'catalog_delay_seconds':16}
 Path('docs/master-integration/baseline-restore.json').write_text(json.dumps(data,indent=2)+'\n')
 print(data)
 b.close()
