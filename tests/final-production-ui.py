"""Exercise real storyboard and VO import in a clean Chromium mobile-sized tab."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path("docs/p2.5c3")
origin = os.getenv("PRODUCTION_ORIGIN", "http://127.0.0.1:3130")
with sync_playwright() as play:
    browser = play.chromium.launch(executable_path="/usr/bin/chromium", args=[
        "--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
    page = browser.new_page(viewport={"width":430,"height":900}, is_mobile=True, has_touch=True)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(origin, wait_until="domcontentloaded")
    page.locator("canvas").first.wait_for(timeout=120000)
    page.get_by_role("button", name="Storyboard", exact=True).click(timeout=60000)
    action = page.get_by_role("button", name="Impor Otomatis Storyboard", exact=False)
    action.wait_for(timeout=60000)
    picker = page.get_by_test_id("p26-storyboard-file-input")
    if not picker.count():
        action.click(timeout=60000)
    picker.set_input_files(str(root/"storyboard-produksi.json"), timeout=90000)
    assert "Siap Bangun" in page.get_by_test_id("p26-preflight-status").inner_text(timeout=120000)
    page.get_by_test_id("p26-confirm-build-btn").click(timeout=60000)
    player = page.get_by_label("Pemutar Episode", exact=True)
    viewport=player.locator("[data-production-viewport=active]")
    viewport.locator("canvas").wait_for(timeout=180000)
    panel=player.get_by_role("button", name="Audio Studio — VO, BGM, SFX")
    if panel.get_attribute("aria-expanded")!="true":
        panel.click(timeout=60000)
    player.get_by_role("button", name="VO & Cast", exact=True).click(timeout=60000)
    player.get_by_role("button", name="Multi-Voice Cast", exact=True).click(timeout=60000)
    for file in ("vo-narator.wav","vo-kibo.wav","vo-lumi.wav"):
        picker=player.locator("label").filter(has_text="Audio Cue").locator('input[type="file"]').first
        picker.set_input_files(str(root/file), timeout=60000)
        player.get_by_text(file, exact=False).first.wait_for(timeout=60000)
    scrub=player.get_by_role("slider",name="Scrubber timeline pemutar")
    def seek(time):
        scrub.evaluate("""(el,value) => {
          const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
          setter.call(el,String(value));el.dispatchEvent(new Event('input',{bubbles:true}));
          el.dispatchEvent(new Event('change',{bubbles:true}));
        }""",time)
    samples=[]
    for time,shot in [(1.18,"pengantar"),(7.24,"serah-terima"),(12.20,"penutup"),(1.18,"pengantar")]:
        seek(time)
        ready=player.locator(f'[data-shot-id="{shot}"][data-camera-ready=true][data-loading-count="0"][data-actor-count="2"]')
        ready.wait_for(timeout=180000)
        captions=player.locator('canvas[aria-label^="Subtitle aktif:"]').first
        captions.wait_for(timeout=60000)
        caption=captions.get_attribute("aria-label").split(": ",1)[1]
        assert len(caption.strip())>=2
        samples.append({"timeSec":time,"shot":shot,"subtitle":caption,"camera":ready.get_attribute("data-camera-pos")})
    assert samples[0]==samples[-1]
    assert not errors, errors
    print(json.dumps({"browser":"Chromium","viewport":[430,900],"physicalDevice":False,
        "usesProductionCanvas":True,"importedVoiceFiles":3,"preflight":True,"repeatedSeekMatches":True,
        "samples":samples,"pageErrors":errors},ensure_ascii=False,indent=2))
    browser.close()
