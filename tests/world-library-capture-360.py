"""Assemble one six-angle contact sheet from the application production renderer."""
import base64
from io import BytesIO
import json
import os
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

directory = Path("docs/p2.5b")
origin = os.environ.get("WORLD_ORIGIN", "http://127.0.0.1:3126")
selected = os.environ.get("WORLD_360_VIEW", "").split()
captions = {
    "front": "Depan", "rear": "Belakang", "side": "Samping kanan",
    "three-quarter": "Tiga perempat (kiri)", "top": "Atas", "interior": "Interior",
}
with sync_playwright() as runner:
    browser = runner.chromium.launch(executable_path="/usr/bin/chromium",
        args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
    page = browser.new_page()
    page.on("console", lambda entry: print(entry.text, flush=True) if entry.text.startswith("captured") else None)
    page.goto(origin + "/api/storage-capabilities")
    page.add_script_tag(path="/tmp/p25b-360-render.js")
    result = page.evaluate("selected=>captureBuilding360(selected)", selected)
    assert result["size"] == [1080, 1920]
    assert result["assets"] == 2
    assert [frame["id"] for frame in result["frames"]] == (selected or list(captions))
    sheet_path = directory / "building-360-contact-sheet.webp"
    data_path = directory / "building-360-render-results.json"
    sheet = Image.open(sheet_path).convert("RGB") if selected else Image.new("RGB", (1080, 1360), "#19191e")
    previous = json.loads(data_path.read_text()) if selected else None
    draw = ImageDraw.Draw(sheet)
    font = ImageFont.truetype("DejaVuSans.ttf", 22)
    for frame in result["frames"]:
        index = list(captions).index(frame["id"])
        assert not frame["cameraAdjusted"], frame
        encoded = base64.b64decode(frame.pop("evidence").split(",")[1])
        tile = Image.open(BytesIO(encoded)).convert("RGB")
        assert tile.size == (1080, 1920)
        x, y = index % 3 * 360, index // 3 * 680
        sheet.paste(tile.resize((360, 640), Image.Resampling.LANCZOS), (x, y))
        draw.text((x + 14, y + 648), captions[frame["id"]], font=font, fill="#F4DFAD")
    sheet.save(sheet_path, quality=94)
    if previous:
        replacements = {frame["id"]: frame for frame in result["frames"]}
        result["frames"] = [replacements.get(frame["id"], frame) for frame in previous["frames"]]
    data_path.write_text(json.dumps(result, indent=2) + "\n")
    browser.close()
