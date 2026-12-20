"""Capture P2.5B contact sheets and the final portrait batch from the production stage."""
import base64
from io import BytesIO
import json
import os
from pathlib import Path
import sys

from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

directory = Path("docs/p2.5b/final")
directory.mkdir(parents=True, exist_ok=True)
origin = os.environ.get("WORLD_ORIGIN", "http://127.0.0.1:3126")
font = ImageFont.truetype("DejaVuSans.ttf", 18)
selected = os.environ.get("WORLD_FINAL_ONLY", "").split()
groups = sys.argv[1:] or ["environments", "buildings", "interiors", "facilities", "objects", "full"]
with sync_playwright() as runner:
    browser = runner.chromium.launch(executable_path="/usr/bin/chromium",
        args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
    for group in groups:
        page = browser.new_page()
        page.on("console", lambda entry: print(entry.text, flush=True) if entry.text.startswith("captured") else None)
        page.goto(origin + "/api/storage-capabilities")
        page.add_script_tag(path="/tmp/p25b-final-render.js")
        result = page.evaluate("([group, selected])=>captureProductionWorld(group, selected)", [group, selected])
        expected = [1080, 1920] if group == "full" else [576, 360]
        assert result["size"] == expected
        frames = result["frames"]
        total = {"environments":10,"buildings":20,"interiors":9,"facilities":8,"objects":11,"full":6}[group]
        assert len(frames) == (len(selected) if selected else total)
        blocked = [frame["id"] for frame in frames if frame["cameraAdjusted"]]
        assert not blocked, blocked
        sheet_path = directory / (group + "-sheet.webp")
        results_path = directory / (group + "-results.json")
        prior = json.loads(results_path.read_text()) if selected else None
        if group != "full":
            columns = 3 if total != 20 else 4
            rows = (total + columns - 1) // columns
            sheet = Image.open(sheet_path).convert("RGB") if selected else Image.new("RGB", (columns * 352, rows * 250), "#202024")
            draw = ImageDraw.Draw(sheet)
        order = [frame["id"] for frame in (prior["frames"] if prior else frames)]
        for frame in frames:
            index = order.index(frame["id"])
            data = base64.b64decode(frame.pop("evidence").split(",")[1])
            tile = Image.open(BytesIO(data)).convert("RGB")
            assert list(tile.size) == expected
            if group == "full":
                (directory / (frame["id"] + ".webp")).write_bytes(data)
            else:
                x, y = index % columns * 352, index // columns * 250
                sheet.paste(tile.resize((352,220), Image.Resampling.LANCZOS), (x,y))
                draw.text((x + 9,y + 225), result["labels"][frame["id"]], font=font, fill="#F6DCAD")
        if group != "full":
            sheet.save(sheet_path, quality=93)
        if prior:
            by_id = {frame["id"]: frame for frame in frames}
            result["frames"] = [by_id.get(frame["id"], frame) for frame in prior["frames"]]
        results_path.write_text(json.dumps(result, indent=2) + "\n")
        page.close()
    browser.close()
