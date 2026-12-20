"""Exercise the world editor through production Storyboard controls."""
import json
import os
import re
from pathlib import Path
from playwright.sync_api import sync_playwright

origin=os.environ.get("WORLD_ORIGIN","http://127.0.0.1:3125")
with sync_playwright() as runner:
    browser=runner.chromium.launch(executable_path="/usr/bin/chromium",
        args=["--enable-unsafe-swiftshader","--use-angle=swiftshader"])
    page=browser.new_page(viewport={"width":1100,"height":860})
    errors=[]
    page.on("pageerror",lambda error:errors.append(str(error)))
    page.goto(origin+"/",wait_until="domcontentloaded")
    page.locator("canvas").first.wait_for(timeout=100000)
    page.get_by_text("Pratinjau sementara",exact=False).wait_for(state="hidden",timeout=100000)
    page.get_by_text("Memulihkan sesi terakhir...",exact=True).wait_for(state="hidden",timeout=100000)
    page.get_by_role("button",name="Storyboard",exact=True).click(timeout=90000)
    add_scene=page.get_by_role("button",name=re.compile("Tambah Adegan"))
    add_scene.click(timeout=60000)
    page.get_by_role("button",name=re.compile("Lokasi & Properti")).last.click(timeout=60000)
    page.get_by_role("button",name="Bangun lokasi",exact=True).last.click(timeout=60000)
    page.wait_for_function("""()=>Array.from(document.querySelectorAll('[aria-label="Pilih lokasi adegan"]'))
        .some(select=>select.value==='sw_house_1')""",timeout=60000)
    print("Rumah linked to first scene",flush=True)
    add_scene.click(timeout=60000)
    page.get_by_role("button",name=re.compile("Lokasi & Properti")).last.click(timeout=60000)
    page.get_by_role("combobox",name="Jenis lingkungan",exact=True).last.select_option("sky")
    page.get_by_role("button",name="Bangun lokasi",exact=True).last.click(timeout=60000)
    page.wait_for_function("""()=>Array.from(document.querySelectorAll('[aria-label="Pilih lokasi adegan"]'))
        .map(select=>select.value).join(',')==='sw_house_1,sw_sky_1'""",timeout=60000)
    assert page.get_by_role("combobox",name="Pilih lokasi adegan",exact=True).last.locator("option").count()>=3
    assert not errors,errors
    result={"scenes":["sw_house_1","sw_sky_1"],"storedTogether":True,"pageErrors":[]}
    Path("docs/p2.5a/ui-check.json").write_text(json.dumps(result,indent=2)+"\n")
    print(result,flush=True)
    browser.close()
