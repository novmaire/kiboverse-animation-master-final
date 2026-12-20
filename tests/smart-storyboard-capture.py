"""Capture selective, actual WebGL evidence for the three Smart Storyboard fixtures."""
import base64
import json
import os
from io import BytesIO
from pathlib import Path
import sys
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

target = Path("docs/p2.5c1")
origin = os.getenv("WORLD_ORIGIN", "http://127.0.0.1:3128")
bundle = os.getenv("STORYBOARD_RENDER_BUNDLE", "/workspace/scratch/p25c1-render.js")
with sync_playwright() as runtime:
    browser = runtime.chromium.launch(executable_path="/usr/bin/chromium",
        args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
    for group in sys.argv[1:] or ["before","after","interior","anomaly"]:
        page = browser.new_page()
        page.on("console", lambda event: print(event.text, flush=True) if event.text.startswith("captured") else None)
        page.goto(origin+"/api/storage-capabilities")
        page.add_script_tag(path=bundle)
        report = page.evaluate("group=>renderSmartStoryboard(group)", group)
        for frame in report["frames"]:
            pixels = base64.b64decode(frame.pop("evidence").split(",")[1])
            photo = Image.open(BytesIO(pixels)).convert("RGB")
            assert photo.size == (680,510)
            assert sum(high-low for low,high in photo.getextrema())>52
            photo.save(target/(frame["id"]+".webp"),quality=94)
        (target/(group+"-renders.json")).write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n")
        page.close()
    browser.close()
font = ImageFont.truetype("DejaVuSans.ttf",19)
if all((target/(stem+".webp")).exists() for stem in ["housing-before","housing-after"]):
    sheet = Image.new("RGB",(1360,552),"#181820")
    draw = ImageDraw.Draw(sheet)
    for index,(stem,title) in enumerate([("housing-before","Sebelum · preset perumahan"),("housing-after","Sesudah · dua blok tambahan")]):
        sheet.paste(Image.open(target/(stem+".webp")),(index*680,0))
        draw.text((index*680+14,520),title,font=font,fill="#e9cea2")
    sheet.save(target/"housing-comparison.webp",quality=94)
