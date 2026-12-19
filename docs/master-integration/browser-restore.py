import json,time
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path('docs/master-integration')
with sync_playwright() as w:
 b=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 p=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
 delayed=[]
 def stall(route):
  route.request.frame.page.wait_for_timeout(16000)
  route.continue_()
 p.route('**/api/permanent-library/list',stall)
 t=time.monotonic()
 p.goto('http://127.0.0.1:3000/',wait_until='domcontentloaded')
 p.locator('canvas').first.wait_for(timeout=60000)
 preview=time.monotonic()-t
 p.get_by_text('Sesi belum dapat dipulihkan.',exact=False).wait_for(timeout=45000)
 saved=p.evaluate('localStorage.getItem("lumi_studio_last_session_v3")')
 p.screenshot(path=str(out/'restore-fallback.png'),timeout=60000)
 assert saved is None
 p.get_by_text('Pratinjau sementara',exact=False).wait_for(state='hidden',timeout=60000)
 p.get_by_text('Sesi belum dapat dipulihkan.',exact=False).wait_for(state='hidden',timeout=60000)
 p.locator('canvas').first.wait_for()
 result={'provisional_seconds':round(preview,2),'no_fallback_save':True,'late_restore_completed':True}
 (out/'restore.json').write_text(json.dumps(result,indent=2)+'\n')
 print(result)
 b.close()
