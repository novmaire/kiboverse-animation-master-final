from playwright.sync_api import sync_playwright
import sys
port=sys.argv[1]
with sync_playwright() as w:
 b=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 p=b.new_page(viewport=dict(width=1366,height=840))
 p.on('pageerror',lambda e:print('ERROR',str(e)[:200]))
 p.on('response',lambda r: print(r.status,r.url[:130]) if r.status>=400 else None)
 p.goto('http://127.0.0.1:'+port);p.wait_for_timeout(4500)
 def click(s):p.get_by_text(s,exact=True).last.click(timeout=60000)
 def snap(s):p.screenshot(path='/tmp/'+port+s+'.png',timeout=90000)
 snap('Lumi');click('Karakter')
 for i in range(2):
  with p.expect_download(timeout=120000) as dl:p.get_by_title('Export Character Package (.zip)',exact=True).nth(i).click(timeout=60000)
  print(dl.value.suggested_filename);dl.value.save_as('/tmp/'+port+str(i)+'.zip')
 click('Pilih');p.wait_for_timeout(4000);click('Sembunyikan Kontrol');snap('Kibo')
 print(p.locator('body').inner_text()[:110])
 b.close()
