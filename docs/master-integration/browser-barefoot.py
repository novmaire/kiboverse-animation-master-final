import json,re
from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as w:
 b=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 p=b.new_page(viewport={'width':1366,'height':840})
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto('http://127.0.0.1:3105/');p.locator('canvas').first.wait_for(timeout=60000)
 p.get_by_text('Pratinjau sementara',exact=False).wait_for(state='hidden',timeout=60000)
 p.get_by_role('button',name='Pakaian',exact=True).first.click(timeout=60000)
 slot=p.get_by_text('Sepatu',exact=True).locator('xpath=../..').first
 slot.get_by_role('button').last.click(timeout=60000)
 p.get_by_role('button',name='Tanpa Sepatu',exact=True).first.click(timeout=60000)
 p.wait_for_function('JSON.parse(localStorage.getItem("kiboverse_p220_composition_v1"))?.barefoot === true',timeout=60000)
 p.get_by_role('button',name='Undo',exact=True).first.click(timeout=60000)
 p.wait_for_function('JSON.parse(localStorage.getItem("kiboverse_p220_composition_v1"))?.barefoot === false',timeout=60000)
 slot.get_by_role('button').last.click(timeout=60000)
 p.get_by_role('button',name='Tanpa Sepatu',exact=True).first.click(timeout=60000)
 p.wait_for_function('JSON.parse(localStorage.getItem("kiboverse_p220_composition_v1"))?.barefoot === true',timeout=60000)
 p.reload(); p.locator('canvas').first.wait_for(timeout=60000)
 p.get_by_text('Pratinjau sementara',exact=False).wait_for(state='hidden',timeout=60000)
 p.get_by_text('Tanpa Sepatu',exact=True).first.wait_for(timeout=60000)
 assert not errors,errors
 p.screenshot(path='docs/master-integration/barefoot-restore.png',timeout=90000)
 print('Barefoot, Undo, dan restore draft: OK')
 b.close()
