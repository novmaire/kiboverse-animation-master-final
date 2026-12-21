"""Run the real production stage and streaming FFmpeg exporter on the fixture."""
import base64
import json
import os
from pathlib import Path
import re
import sys
from playwright.sync_api import sync_playwright

mode = sys.argv[1]
target = Path("docs/p2.5c3")
source = "storyboard-produksi" if mode in ("demo", "check") else "storyboard-120-detik"
storyboard = (target/(source+".json")).read_text()
references = json.loads((target/(source+"-vo.json")).read_text())
voices = {key: {"fileName": filename, "encoded": base64.b64encode((target/filename).read_bytes()).decode()}
          for key, filename in references.items()}
origin = os.getenv("PRODUCTION_ORIGIN","http://127.0.0.1:3129")
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path="/usr/bin/chromium",args=[
        "--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-background-timer-throttling"])
    page = browser.new_page()
    page.on("console",lambda msg: print(msg.text,flush=True) if msg.text.startswith("export") else None)
    page.goto(origin+"/api/storage-capabilities")
    html=page.request.get(origin).text()
    for href in re.findall(r'<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"',html):
        page.add_style_tag(url=origin+href)
    page.add_script_tag(path=os.getenv("PRODUCTION_BUNDLE","/workspace/scratch/p253-render.js"))
    args=[storyboard,voices,mode!="check",float(os.getenv("PRODUCTION_SCENE_SCALE","1"))]
    if mode=="check":
        page.evaluate("args => { window.productionProof = runFinalProduction(...args); }",args)
        page.get_by_role("button",name="Aktifkan audio pengujian").press("Enter",timeout=60000)
        result=page.evaluate("window.productionProof")
        print(json.dumps(result,ensure_ascii=False,indent=2))
    else:
        result=page.evaluate("args => runFinalProduction(...args)",args)
        response = page.request.get(origin+result["result"]["downloadUrl"],timeout=120000)
        assert response.ok
        (target/(mode+".mp4")).write_bytes(response.body())
        (target/(mode+"-export.json")).write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n")
    browser.close()
