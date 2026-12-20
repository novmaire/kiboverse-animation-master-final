"""Place and tune permanent fantasy entries in the production UI."""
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

    api = page.request.get(origin + "/assets/world/p2.5b/catalog.json")
    assert api.ok
    catalog = api.json()
    assert catalog["total"] == 267
    placed = {
        "special-environment": ("Gurun", "desert"),
        "animal": ("Kucing belang", "cat-tabby"),
        "monster": ("Slime", "slime"),
        "weather": ("Hujan", "rain"),
        "vfx": ("Portal", "portal"),
    }
    for category, (label, asset) in placed.items():
        library.get_by_role("combobox", name="Kategori aset dunia").select_option(category, timeout=60000)
        library.get_by_role("textbox", name="Cari aset dunia").fill(label)
        page.wait_for_function("(asset)=>Array.from(document.images).some(e=>e.src.endsWith('/'+asset+'.png')&&e.naturalWidth===160)", arg=asset, timeout=60000)
        library.get_by_role("button", name=label, exact=True).click(timeout=60000)
        print("Placed " + asset, flush=True)
    page.get_by_role("img", name="Denah ringkas Gurun").wait_for(timeout=60000)
    menu = page.get_by_text("Makhluk, cuaca & VFX", exact=False).last
    menu.click()
    tools = menu.locator("..")
    cat = tools.get_by_role("group", name="Kucing belang", exact=True)
    cat.get_by_label("Gerak").select_option("run")
    cat.get_by_label("Ekspresi").select_option("alert")
    cat.get_by_label("Skala").fill("1.25")
    cat.get_by_label("X cm").fill("145")
    portal = tools.get_by_role("group", name="Portal", exact=True)
    portal.get_by_label("Attachment").select_option(label="Kucing belang")
    portal.get_by_label("Intensitas").fill("1.6")
    rain = tools.get_by_role("group", name="Hujan", exact=True)
    rain.get_by_label("Kepadatan").fill("85")
    assert cat.get_by_label("Gerak").input_value() == "run"
    assert cat.get_by_label("Ekspresi").input_value() == "alert"
    assert cat.get_by_label("Skala").input_value() == "1.25"
    assert cat.get_by_label("X cm").input_value() == "145"
    assert portal.get_by_label("Attachment").input_value().startswith("actor:creature_cat-tabby_")
    assert portal.get_by_label("Intensitas").input_value() == "1.6"
    assert rain.get_by_label("Kepadatan").input_value() == "85"
    page.get_by_title("Seek ke posisi shot ini di Pemutar").last.click(timeout=60000)
    player = page.get_by_label("Pemutar Episode", exact=True)
    player.locator("canvas").wait_for(timeout=60000)
    player.get_by_role("button", name="Putar", exact=True).click(timeout=60000)
    player.get_by_role("button", name="Jeda", exact=True).wait_for(timeout=60000)
    player.get_by_role("button", name="Jeda", exact=True).click(timeout=60000)
    assert not player.get_by_text("Preview 3D Tidak Tersedia", exact=True).is_visible()
    assert not errors, errors
    print(json.dumps({"browser": "Chromium, viewport ponsel 430×900",
        "catalog": 267, "placements": [row[1] for row in placed.values()],
        "changed": ["motion", "expression", "scale", "positionCm.x", "intensity", "density", "attachment"],
        "previewPlayback": True, "pageErrors": errors}, indent=2))
    browser.close()
