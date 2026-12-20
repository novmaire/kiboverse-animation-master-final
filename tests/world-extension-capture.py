"""Render the 51 registered additions and derive contact sheets and PNG thumbnails."""
import base64
from io import BytesIO
import json
import os
from pathlib import Path
import sys

from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

root = Path("docs/p2.5b/extension")
root.mkdir(parents=True, exist_ok=True)
thumbs = Path("public/assets/world/p2.5b/thumbs")
expected = {"building": 8, "vehicle": 8, "interior": 10, "story": 15, "environment-component": 10}
origin = os.environ.get("WORLD_ORIGIN", "http://127.0.0.1:3126")
selected = os.environ.get("WORLD_EXTENSION_ONLY", "").split()
font = ImageFont.truetype("DejaVuSans.ttf", 19)
with sync_playwright() as runner:
    browser = runner.chromium.launch(executable_path="/usr/bin/chromium",
        args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
    for category in sys.argv[1:] or expected:
        page = browser.new_page()
        page.on("console", lambda e: print(e.text, flush=True) if e.text.startswith("captured") else None)
        page.goto(origin + "/api/storage-capabilities")
        page.add_script_tag(path="/tmp/p25b-extension-render.js")
        result = page.evaluate("([category,selected])=>captureExtension(category,selected)", [category,selected])
        assert result["size"] == [560, 420]
        assert len(result["frames"]) == (len(selected) if selected else expected[category])
        cols = 4 if expected[category] <= 8 else 5
        rows = (expected[category] + cols - 1) // cols
        sheet_path = root / (category + "-sheet.webp")
        data_path = root / (category + "-renders.json")
        previous = json.loads(data_path.read_text()) if selected else None
        order = [frame["id"] for frame in (previous["frames"] if previous else result["frames"])]
        sheet = Image.open(sheet_path).convert("RGB") if selected else Image.new("RGB", (cols * 280, rows * 244), "#202026")
        draw = ImageDraw.Draw(sheet)
        for frame in result["frames"]:
            index = order.index(frame["id"])
            photo = Image.open(BytesIO(base64.b64decode(frame.pop("evidence").split(",")[1]))).convert("RGB")
            assert photo.size == (560, 420)
            assert not frame["cameraAdjusted"], [frame["id"], frame["warnings"], frame["camera"]]
            x, y = index % cols * 280, index // cols * 244
            sheet.paste(photo.resize((280, 210), Image.Resampling.LANCZOS), (x, y))
            draw.text((x + 10, y + 215), result["labels"][frame["id"]], font=font, fill="#F6DBA5")
            photo.resize((160, 120), Image.Resampling.LANCZOS).save(thumbs / (frame["id"] + ".png"))
        sheet.save(sheet_path, quality=94)
        if previous:
            updates = {frame["id"]: frame for frame in result["frames"]}
            result["frames"] = [updates.get(frame["id"],frame) for frame in previous["frames"]]
        data_path.write_text(json.dumps(result, indent=2) + "\n")
        page.close()
    browser.close()
