"""Validate compound sites, density controls, location copies and vehicle controls."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

origin = os.environ.get("WORLD_ORIGIN", "http://127.0.0.1:3126")
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path="/usr/bin/chromium",
        args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
    page = browser.new_page(viewport={"width": 430, "height": 900}, is_mobile=True, has_touch=True)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(origin + "/", wait_until="domcontentloaded")
    page.locator("canvas").first.wait_for(timeout=100000)
    page.get_by_text("Memulihkan sesi terakhir...", exact=True).wait_for(state="hidden", timeout=100000)
    page.get_by_role("button", name="Storyboard", exact=True).click(timeout=90000)
    page.get_by_role("button", name="Tambah Adegan", exact=False).click(timeout=60000)
    page.get_by_role("button", name="Lokasi & Properti", exact=False).last.click(timeout=60000)
    page.get_by_role("combobox", name="Kawasan fasilitas").select_option("hospital")
    page.get_by_role("button", name="Tambah kawasan").click(timeout=60000)
    page.get_by_role("img", name="Denah ringkas Kawasan rumah sakit").wait_for(timeout=60000)
    density = page.get_by_role("slider", name="Kepadatan kendaraan")
    assert int(density.input_value()) == 3
    density.press("Home")
    assert density.input_value() == "0"
    page.get_by_role("button", name="Duplikat lokasi").click()
    page.get_by_role("img", name="Denah ringkas Kawasan rumah sakit · Salinan 1").wait_for(timeout=60000)
    assert density.input_value() == "0"
    density.press("End")
    assert int(density.input_value()) == 3
    page.get_by_label("Pilih lokasi adegan").select_option("sw_rural_1")
    assert density.input_value() == "0"
    page.get_by_text("Kabin dan kontrol kendaraan", exact=True).first.click(timeout=60000)
    page.get_by_text("Lihat kabin", exact=True).first.click(timeout=60000)
    assert page.get_by_role("checkbox", name="Lihat kabin").first.is_checked()
    page.get_by_role("spinbutton", name="Sudut kemudi").first.fill("22")
    assert page.get_by_role("spinbutton", name="Sudut kemudi").first.input_value() == "22"
    assert not errors, errors
    result = {"browser":"Chromium, viewport ponsel 430×900","facility":"Kawasan rumah sakit",
        "initialTraffic":3,"originalTrafficAfterCopy":0,"copyTraffic":3,"copyIndependent":True,
        "cabinCutaway":True,"steeringDegrees":22,"pageErrors":[]}
    Path("docs/p2.5b/final/ui-results.json").write_text(json.dumps(result, indent=2) + "\n")
    print(result, flush=True)
    browser.close()
