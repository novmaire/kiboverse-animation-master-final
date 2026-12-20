"""Exercise preflight, atomic import, Pemutar, and scoped expansion preview in Chromium."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

origin = os.getenv("WORLD_ORIGIN", "http://127.0.0.1:3128")
with sync_playwright() as play:
    browser = play.chromium.launch(executable_path="/usr/bin/chromium",
        args=["--enable-unsafe-swiftshader","--use-angle=swiftshader"])
    page = browser.new_page(viewport={"width":430,"height":900}, is_mobile=True, has_touch=True)
    errors=[]
    page.on("pageerror",lambda error:errors.append(str(error)))
    page.goto(origin,wait_until="domcontentloaded")
    page.locator("canvas").first.wait_for(timeout=120000)
    page.get_by_text("Memulihkan sesi terakhir...",exact=True).wait_for(state="hidden",timeout=120000)
    page.get_by_role("button",name="Storyboard",exact=True).click(timeout=60000)
    page.get_by_role("button",name="Impor Otomatis Storyboard",exact=False).click(timeout=60000)
    upload=page.get_by_test_id("p26-storyboard-file-input")
    upload.set_input_files(str(Path("docs/p2.5c1/test-a-perumahan-kota.json")))
    page.get_by_text("Smart Storyboard · Resolusi dan perluasan",exact=True).wait_for(timeout=120000)
    assert "Siap Bangun" in page.get_by_test_id("p26-preflight-status").inner_text()
    page.get_by_test_id("p26-confirm-build-btn").click(timeout=60000)
    player=page.get_by_label("Pemutar Episode",exact=True)
    player.locator("canvas").wait_for(timeout=120000)
    assert not player.get_by_text("Preview 3D Tidak Tersedia",exact=True).is_visible()
    page.get_by_role("button",name="Storyboard",exact=True).click(timeout=60000)
    page.get_by_role("button",name="Lokasi & Properti",exact=False).first.click(timeout=60000)
    marker=page.get_by_text("World Auto Expansion",exact=True).first
    marker.click(timeout=60000)
    panel=marker.locator("..")
    panel.get_by_role("button",name="Pratinjau perluasan",exact=True).click(timeout=60000)
    panel.get_by_role("img",name="Denah pratinjau perluasan").wait_for(timeout=60000)
    panel.get_by_role("button",name="Terapkan perubahan").click(timeout=60000)
    panel.get_by_text("Perubahan diterapkan pada lokasi ini.",exact=True).wait_for(timeout=60000)
    panel.get_by_role("button",name="Undo lokasi").click(timeout=60000)
    panel.get_by_text("Perubahan lokasi dikembalikan.",exact=True).wait_for(timeout=60000)
    panel.get_by_label("Kunci lokasi").check()
    assert panel.get_by_role("button",name="Pratinjau perluasan",exact=True).is_disabled()
    assert not errors,errors
    print(json.dumps({"browser":"Chromium 430×900","preflight":True,"episodeCommitted":True,
        "productionPreview":True,"expansionPlanPreview":True,"apply":True,"undo":True,"locationLock":True,"pageErrors":errors},indent=2))
    browser.close()
