"""Capture WebGL evidence from the production prototype page."""
import base64
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

review = Path("docs/p2.3a")
assets = Path("public/assets/prototypes/p2.3a")
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path="/usr/bin/chromium",
        args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
    page = browser.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto("http://127.0.0.1:3123/prototypes/p2.3a/?capture")
    page.wait_for_function("typeof window.prototypeEvidence === 'function'")
    names = sys.argv[1:] or [
        "faces","skin","expressions","hair-npc","hair-kibo","hair-lumi","body","full-hd",
        "adult-male","adult-female","boy","girl",
    ]
    for name in names:
        samples = page.evaluate("ids => window.prototypeEvidence(ids)", [name])
        directory = assets if name in ["adult-male","adult-female","boy","girl"] else review
        (directory / (name+".png")).write_bytes(base64.b64decode(samples[name].split(",")[1]))
        print(name, flush=True)
    assert not errors, errors
    page.goto("http://127.0.0.1:3123/prototypes/p2.3a/")
    page.get_by_text("Render siap", exact=True).wait_for(timeout=60000)
    page.locator("[name=character]").select_option("kibo")
    page.get_by_text("Render siap", exact=True).wait_for(timeout=60000)
    page.locator("[name=hair]").select_option("original")
    page.get_by_text("Render siap", exact=True).wait_for(timeout=60000)
    assert not errors, errors
    browser.close()
