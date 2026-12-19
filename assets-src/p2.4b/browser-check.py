"""Smoke test the built application and Character Package in a clean Chromium profile."""
import json
import os
import re
from pathlib import Path

from playwright.sync_api import sync_playwright

origin = os.environ.get("HAIR_ORIGIN", "http://127.0.0.1:3124")
out = Path("docs/p2.4b")
with sync_playwright() as runner:
    browser = runner.chromium.launch(executable_path="/usr/bin/chromium",
        args=["--enable-unsafe-swiftshader","--use-angle=swiftshader"])
    page = browser.new_page(viewport={"width":1120,"height":820})
    requests, errors = [], []
    page.on("request", lambda req: requests.append(req.url))
    page.on("pageerror", lambda error: errors.append(str(error)))
    if os.environ.get("HAIR_UI_ONLY")!="1":
        page.goto(origin+"/api/storage-capabilities")
        page.add_script_tag(path="/tmp/p24b-package.js")
        result = page.evaluate("()=>checkHairPackage()")
        (out/"package-roundtrip.json").write_text(json.dumps(result,indent=2)+"\n")
        print("ZIP round-trip passed",flush=True)
    requests.clear()
    page.goto(origin+"/")
    page.locator("canvas").first.wait_for(timeout=90000)
    page.get_by_text("Memulihkan sesi terakhir...",exact=True).wait_for(state="hidden",timeout=90000)
    def open_tab(name):
        control=page.get_by_role("button",name=name,exact=True).last
        control.click(timeout=90000)
    open_tab("Rambut")
    catalog=page.get_by_role("heading",name="Koleksi Rambut 3D Permanen")
    catalog.wait_for(timeout=90000)
    assert not any(re.search(r'/assets/hair/p2\.4b/.*\.glb$',url) for url in requests)
    page.get_by_role("button",name="HM01 · Messy Layered").click(timeout=90000)
    page.get_by_text("Pilih NPC atau duplikat karakter",exact=False).wait_for(timeout=90000)
    assert not any(re.search(r'/assets/hair/p2\.4b/.*\.glb$',url) for url in requests)
    open_tab("Karakter")
    page.get_by_role("img",name="NPC · Perempuan dewasa",exact=True).last.locator("..").click(timeout=90000)
    open_tab("Rambut")
    card=page.get_by_role("button",name="HF04 · High Ponytail")
    card.click(timeout=90000)
    page.wait_for_function("document.querySelector('button[aria-pressed=true]') !== null")
    page.get_by_role("button",name="Golden Blonde",exact=True).click(timeout=90000)
    page.get_by_role("button",name="Golden Blonde",exact=True).evaluate("(el)=>el.scrollIntoView({block:'center'})")
    page.screenshot(path=str(out/"hair-library.png"),timeout=90000)
    assert any(url.endswith('/assets/hair/p2.4b/hf04.glb') for url in requests)
    assert not any(url.endswith('/assets/hair/p2.4b/hm01.glb') for url in requests)
    print("Library selection, lazy load, protection and recolor passed",flush=True)
    snapshot = page.wait_for_function("""() => {
        const raw = localStorage.getItem('lumi_studio_last_session_v3');
        if (!raw) return null;
        const value = JSON.parse(raw);
        const hair = value.externalConfig;
        return hair?.activeId === 'hf04' && hair.color.toLowerCase() === '#c5a36b' ? hair : null;
    }""", timeout=90000).json_value()
    assert snapshot["fitVersion"]==4
    assert not errors,errors
    print("Saved session contains the selected GLB, custom color and fitting",flush=True)
    browser.close()
