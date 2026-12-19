from playwright.sync_api import sync_playwright
with sync_playwright() as w:
 b=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 for i in range(2):
  p=b.new_page(viewport=dict(width=1366,height=840))
  p.on('pageerror',lambda e:print('ERROR',str(e)[:200]))
  p.goto('http://127.0.0.1:3000');p.wait_for_timeout(3700)
  p.get_by_text('Karakter',exact=True).last.click(timeout=60000)
  p.locator('label').filter(has_text='Import (.zip / .json)').locator('input').set_input_files('/tmp/3000'+str(i)+'.zip',timeout=60000)
  try:
   notice=p.get_by_text('berhasil ditambahkan ke Character Library').first
   notice.wait_for(state='attached',timeout=45000);print('IMPORT',i,notice.text_content())
  except Exception:print('problem',p.locator('body').inner_text()[-1400:])
  p.close()
 b.close()
