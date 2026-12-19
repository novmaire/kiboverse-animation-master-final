from playwright.sync_api import sync_playwright
with sync_playwright() as w:
 b=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 p=b.new_page()
 p.on('pageerror',lambda e:print('ERROR',e))
 p.on('console',lambda m:print(m.text[:180]) if m.text.startswith('ZIP') else None)
 p.add_script_tag(path='/tmp/zip21.js')
 print('snapshots',p.evaluate('()=>testPackages()'))
 print('lip sync',p.evaluate('()=>testLips()'))
 b.close()
