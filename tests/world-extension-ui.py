"""Verify catalog search, tower options, and a mechanical cue in the production UI."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

origin = os.environ.get("WORLD_ORIGIN", "http://127.0.0.1:3126")
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path="/usr/bin/chromium",
        args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
    page = browser.new_page(viewport={"width":430,"height":900}, is_mobile=True, has_touch=True)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(origin + "/", wait_until="domcontentloaded")
    page.locator("canvas").first.wait_for(timeout=100000)
    page.get_by_text("Memulihkan sesi terakhir...", exact=True).wait_for(state="hidden", timeout=100000)
    page.get_by_role("button",name="Storyboard",exact=True).click(timeout=90000)
    page.get_by_role("button",name="Tambah Adegan",exact=False).click(timeout=60000)
    page.get_by_role("button",name="Lokasi & Properti",exact=False).last.click(timeout=60000)
    page.get_by_text("Permanent Environment & 3D Asset Library",exact=True).click(timeout=60000)
    library = page.locator("details").filter(has=page.get_by_text("Permanent Environment & 3D Asset Library",exact=True)).last
    library.get_by_role("textbox",name="Cari aset dunia").fill("pencakar")
    library.get_by_role("spinbutton",name="Lantai",exact=True).fill("12")
    library.get_by_role("combobox",name="Fasad",exact=True).select_option("bronze")
    library.get_by_role("button",name="Gedung pencakar langit",exact=True).click(timeout=60000)
    page.get_by_role("img",name="Denah ringkas Gedung pencakar langit").wait_for(timeout=60000)
    library.get_by_role("combobox",name="Kategori aset dunia").select_option("story")
    library.get_by_role("textbox",name="Cari aset dunia").fill("laptop")
    library.get_by_role("button",name="Laptop",exact=True).click(timeout=60000)
    page.wait_for_function("()=>Array.from(document.images).some(img=>img.src.endsWith('/laptop.png')&&img.naturalWidth>0)")
    card = page.get_by_text("Laptop",exact=True).last.locator("xpath=../../..")
    card.get_by_text("Interaksi, warna, dan mekanisme",exact=True).click()
    card.get_by_role("spinbutton",name="Bukaan").fill("0.4")
    assert card.get_by_role("spinbutton",name="Bukaan").input_value() == "0.4"
    card.get_by_role("button",name="Animasikan",exact=True).click()
    page.get_by_text("mechanical",exact=True).wait_for(timeout=60000)
    assert not errors,errors
    result={"browser":"Chromium, viewport ponsel 430×900","tower":{"floors":12,"facade":"bronze"},
        "searched":"laptop","thumbnail":True,"placed":True,"previewRatio":0.4,"cue":"mechanical","pageErrors":[]}
    Path("docs/p2.5b/extension/ui-results.json").write_text(json.dumps(result,indent=2)+"\n")
    print(result,flush=True)
    browser.close()
