"""Verify custom creature sizing and a live WebGL preview in the production UI."""
import json
import os
from playwright.sync_api import sync_playwright

origin = os.environ.get("WORLD_ORIGIN", "http://127.0.0.1:3127")
with sync_playwright() as runner:
    browser = runner.chromium.launch(executable_path="/usr/bin/chromium",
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
    library_title = "Permanent Environment & 3D Asset Library"
    page.get_by_text(library_title, exact=True).last.click(timeout=60000)
    library = page.locator("details").filter(has=page.get_by_text(library_title, exact=True)).last
    for group, label in [("special-environment", "Gurun"), ("animal", "Kucing belang"), ("monster","Makhluk bayangan")]:
        library.get_by_role("combobox", name="Kategori aset dunia").select_option(group, timeout=60000)
        library.get_by_role("textbox", name="Cari aset dunia").fill(label)
        library.get_by_role("button", name=label, exact=True).click(timeout=60000)
    menu = page.get_by_text("Makhluk, cuaca & VFX", exact=False).last
    menu.click()
    controls = menu.locator("..")
    cat = controls.get_by_role("group", name="Kucing belang", exact=True)
    shadow = controls.get_by_role("group", name="Makhluk bayangan", exact=True)
    cat.get_by_role("button", name="Mini", exact=True).click()
    assert float(cat.get_by_label("Tinggi (cm)").input_value()) < 12
    cat.get_by_role("button", name="Reset ukuran asli").click()
    original = float(cat.get_by_label("Tinggi (cm)").input_value())
    assert 35 < original < 45
    shadow.get_by_label("Ekspresi").select_option("threatening")
    shadow.get_by_role("button", name="Pratinjau ukuran", exact=True).click()
    live = shadow.get_by_label("Pratinjau 3D ukuran makhluk").locator("canvas")
    live.wait_for(timeout=60000)
    before = live.screenshot()
    shadow.get_by_label("Tinggi (cm)").fill("2000")
    shadow.get_by_label("Tinggi (cm)").press("Enter")
    assert float(shadow.get_by_label("Tinggi (cm)").input_value()) == 2000
    shadow.get_by_label("Kunci proporsi").uncheck()
    shadow.get_by_label("Lebar (cm)").fill("160")
    shadow.get_by_label("Lebar (cm)").press("Enter")
    assert float(shadow.get_by_label("Lebar (cm)").input_value()) == 160
    assert shadow.get_by_label("Skala X").is_visible()
    assert float(shadow.get_by_label("Tinggi (cm)").input_value()) == 2000
    assert abs(float(cat.get_by_label("Tinggi (cm)").input_value())-original) < .01
    after = live.screenshot()
    assert before != after
    shadow.get_by_role("button", name="Tutup pratinjau ukuran").click()
    assert live.count() == 0
    page.get_by_title("Seek ke posisi shot ini di Pemutar").last.click(timeout=60000)
    player = page.get_by_label("Pemutar Episode", exact=True)
    player.locator("canvas").wait_for(timeout=60000)
    player.get_by_role("button", name="Putar", exact=True).click(timeout=60000)
    player.get_by_role("button", name="Jeda", exact=True).wait_for(timeout=60000)
    assert not player.get_by_text("Preview 3D Tidak Tersedia", exact=True).is_visible()
    assert not errors,errors
    print(json.dumps({"browser":"Chromium 430×900", "catHeightCm":original,"shadowHeightCm":2000,
        "shadowWidthCm":160,"independentSize":True,"previewFrameChanged":True,"player":True,"pageErrors":errors},indent=2))
    browser.close()
