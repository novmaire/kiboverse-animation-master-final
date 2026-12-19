from playwright.sync_api import sync_playwright
with sync_playwright() as w:
 b=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 for n,x,y in [ ('desktop',1366,840)]:
  p=b.new_page(viewport=dict(width=x,height=y),has_touch=n=='mobile',is_mobile=n=='mobile')
  p.on('pageerror',lambda e: print('ERROR',str(e)[:180]))
  p.on('response',lambda r: print(r.status,r.url[:130]) if r.status>=400 else None)
  p.goto('http://127.0.0.1:3000/');p.wait_for_timeout(3600)
  def shot(s):
   print(n,s,p.locator('body').inner_text()[:120],p.locator('canvas').count());p.screenshot(path='/tmp/'+n+s+'.png',timeout=60000)
  def click(s):p.get_by_text(s,exact=True).last.click(timeout=15000)
  shot('Lumi')
  if n=='desktop':
   click('Karakter');p.wait_for_timeout(1500);print(p.locator('body').inner_text()[-1100:]);print(p.get_by_text('Kibo',exact=True).first.evaluate('e=>e.parentElement.parentElement.outerHTML.slice(0,540)'))
   click('Pilih');p.wait_for_timeout(3800);print(p.locator('body').inner_text()[:420]);click('Sembunyikan Kontrol');shot('Kibo');click('Pemutar');print(p.locator('body').inner_text()[:180]);click('Sampul');print(p.locator('body').inner_text()[:180])
  else:
   click('Storyboard');p.wait_for_timeout(500);print(p.locator('body').inner_text()[:150])
  p.close()
 b.close()
