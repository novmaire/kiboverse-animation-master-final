from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as w:
 b=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 p=b.new_page(viewport={'width':1366,'height':840})
 p.goto('http://127.0.0.1:3102/');p.locator('canvas').first.wait_for(timeout=60000)
 p.get_by_text('Pratinjau sementara',exact=False).wait_for(state='hidden',timeout=60000)
 p.get_by_text('Lumi - Standar Utama',exact=True).first.wait_for(timeout=60000)
 p.screenshot(path='docs/master-integration/lumi.png',timeout=120000)
 p.get_by_role('button',name='Karakter',exact=True).last.click(timeout=60000)
 p.get_by_role('button',name='Pilih',exact=True).last.click(timeout=60000)
 p.get_by_text('Kibo',exact=True).first.wait_for(timeout=60000)
 p.screenshot(path='docs/master-integration/kibo.png',timeout=120000)
 b.close()
