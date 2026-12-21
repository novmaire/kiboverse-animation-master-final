"""Import the transportation storyboard in a clean Chromium project and seek across its cuts."""
import json
import os
from pathlib import Path

from playwright.sync_api import sync_playwright


fixture = Path("docs/p2.5c2/test-c-transportasi.json")
origin = os.getenv("WORLD_ORIGIN", "http://127.0.0.1:3128")
with sync_playwright() as play:
    browser = play.chromium.launch(executable_path="/usr/bin/chromium",
        args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
    page = browser.new_page(viewport={"width":430,"height":900}, is_mobile=True, has_touch=True)
    errors = []
    page.on("pageerror",lambda error:errors.append(str(error)))
    page.goto(origin,wait_until="domcontentloaded")
    page.locator("canvas").first.wait_for(timeout=120000)
    page.get_by_role("button",name="Storyboard",exact=True).click(timeout=60000)
    import_button = page.get_by_role("button",name="Impor Otomatis Storyboard",exact=False)
    import_button.wait_for(timeout=60000)
    upload = page.get_by_test_id("p26-storyboard-file-input")
    if not upload.count():
        import_button.click(timeout=60000)
    upload.set_input_files(str(fixture),timeout=90000)
    assert "Siap Bangun" in page.get_by_test_id("p26-preflight-status").inner_text(timeout=120000)
    page.get_by_test_id("p26-confirm-build-btn").click(timeout=60000)
    player = page.get_by_label("Pemutar Episode",exact=True)
    stage = player.locator("[data-production-viewport=active]")
    stage.locator("canvas").wait_for(timeout=120000)
    scrub = player.get_by_role("slider",name="Scrubber timeline pemutar")
    samples = []
    for time, shot in [(1.66,"pikap-bergerak"),(4.90,"lift-bergerak"),(7.42,"eskalator-bergerak"),(1.66,"pikap-bergerak")]:
        scrub.evaluate("""(el,value) => {
            const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
            set.call(el,String(value)); el.dispatchEvent(new Event('input',{bubbles:true}));
            el.dispatchEvent(new Event('change',{bubbles:true}));
        }""",time)
        ready = player.locator(f'[data-shot-id="{shot}"][data-camera-ready=true][data-loading-count="0"][data-actor-count="1"]')
        ready.wait_for(timeout=90000)
        metrics = ready.evaluate("""el => ({camera:el.dataset.cameraPos,geometries:Number(el.dataset.memGeo),
            textures:Number(el.dataset.memTex),missing:Number(el.dataset.missingWorldCount)})""")
        assert metrics["missing"] == 0
        samples.append({"timeSec":time,"shot":shot,**metrics})
    assert samples[0]["camera"] == samples[-1]["camera"]
    assert not errors, errors
    print(json.dumps({"browser":"Chromium","viewport":[430,900],"physicalDevice":False,
        "preflight":True,"productionPreview":True,"seekForwardAndBackward":True,"samples":samples,"pageErrors":errors},indent=2))
    browser.close()
