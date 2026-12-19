from playwright.sync_api import sync_playwright
with sync_playwright() as w:
 b=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 p=b.new_page(viewport=dict(width=1366,height=840))
 p.on('pageerror',lambda e:print('ERROR',str(e)[:140]))
 p.on('response',lambda r:print('HTTP',r.status,r.url[:100]) if r.status>=400 else None)
 p.goto('http://127.0.0.1:3000');p.wait_for_timeout(3500)
 p.get_by_text('Wajah',exact=True).first.click(timeout=60000)
 for gender in ['Female','Male']:
  btn=p.get_by_role('button',name='NPC '+gender+' Universal Face',exact=True).first
  btn.click(timeout=60000)
  p.wait_for_timeout(1400)
  print(gender,btn.get_attribute('aria-pressed'),p.get_by_text('Mengantuk',exact=True).count(),p.get_by_text('Berkedip',exact=True).count())
  assert btn.get_attribute('aria-pressed')=='true'
 b.close()
