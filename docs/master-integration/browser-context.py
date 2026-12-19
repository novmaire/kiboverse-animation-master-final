import json
from playwright.sync_api import sync_playwright
with sync_playwright() as w:
 b=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 p=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
 p.goto('http://127.0.0.1:3102/')
 p.locator('canvas').first.wait_for(timeout=60000)
 p.get_by_text('Pratinjau sementara',exact=False).wait_for(state='hidden',timeout=60000)
 print(p.evaluate('''async () => {
 const canvas=document.querySelector('canvas');
 const gl=canvas.getContext('webgl2');
 const ext=gl.getExtension('WEBGL_lose_context');
 if(!ext) return {available:false};
 const event = name => new Promise((resolve,reject)=>{
   const id=setTimeout(()=>reject(Error(name+' timeout')),20000);
   canvas.addEventListener(name,()=>{clearTimeout(id);resolve();},{once:true});
 });
 const lost=event('webglcontextlost');
 ext.loseContext();
 await lost;
 const wasLost=gl.isContextLost();
 const restored=event('webglcontextrestored');
 await new Promise(resolve=>setTimeout(resolve,350));
 ext.restoreContext();
 await restored;
 return {wasLost, restored:!gl.isContextLost(), sameCanvas:canvas===document.querySelector('canvas')};
 }'''))
 b.close()
