"""Exercise the permanent world library on a fresh mobile-sized browser context."""
import json
import os
import re
from pathlib import Path
from playwright.sync_api import sync_playwright

origin=os.environ.get("WORLD_ORIGIN","http://127.0.0.1:3126")
with sync_playwright() as runner:
    browser=runner.chromium.launch(executable_path="/usr/bin/chromium",
        args=["--enable-unsafe-swiftshader","--use-angle=swiftshader"])
    page=browser.new_page(viewport={"width":430,"height":900},is_mobile=True,has_touch=True)
    errors=[]
    page.on("pageerror",lambda error:errors.append(str(error)))
    page.goto(origin+"/",wait_until="domcontentloaded")
    page.locator("canvas").first.wait_for(timeout=100000)
    page.get_by_text("Memulihkan sesi terakhir...",exact=True).wait_for(state="hidden",timeout=100000)
    page.get_by_role("button",name="Storyboard",exact=True).click(timeout=90000)
    page.get_by_role("button",name=re.compile("Tambah Adegan")).click(timeout=60000)
    page.get_by_role("button",name=re.compile("Lokasi & Properti")).last.click(timeout=60000)
    page.get_by_text("Permanent Environment & 3D Asset Library",exact=True).click(timeout=60000)
    catalog=page.locator("details").filter(has=page.get_by_text("Permanent Environment & 3D Asset Library",exact=True)).last
    catalog.get_by_role("button",name="Rumah modern",exact=True).click(timeout=60000)
    page.wait_for_function("""()=>Array.from(document.querySelectorAll('[aria-label="Pilih lokasi adegan"]'))
        .some(select=>select.value==='lib_modern-house_1')""",timeout=60000)
    catalog.get_by_role("combobox",name="Kategori aset dunia").select_option("exterior")
    catalog.get_by_role("textbox",name="Cari aset dunia").fill("planter")
    assert catalog.locator("img").count()==1
    catalog.locator("img").wait_for()
    page.wait_for_function("""()=>Array.from(document.images).some(img=>img.src.endsWith('/planter.png')&&img.naturalWidth>0)""")
    catalog.get_by_role("button",name=re.compile("Pot")).click(timeout=60000)
    assert page.get_by_text("Pot persegi",exact=True).count()>=2
    catalog.get_by_role("combobox",name="Kategori aset dunia").select_option("sky")
    catalog.get_by_role("textbox",name="Cari aset dunia").fill("")
    catalog.get_by_role("button",name="Biru jernih",exact=True).click(timeout=60000)
    assert not errors,errors
    result={"browser":"Chromium (mobile viewport, SwiftShader)","location":"lib_modern-house_1",
        "prop":"planter","sky":"clear","pageErrors":[]}
    Path("docs/p2.5b/ui-check.json").write_text(json.dumps(result,indent=2)+"\n")
    print(result,flush=True)
