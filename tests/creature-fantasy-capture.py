"""Capture the added library via the production WebGL stage."""
import base64
from io import BytesIO
import json
import os
from pathlib import Path
import sys

from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

root = Path("docs/p2.5b/creature-fantasy")
root.mkdir(parents=True, exist_ok=True)
thumbs = Path("public/assets/world/p2.5b/thumbs")
groups = {"animal": 20, "monster": 10, "special-environment": 6, "weather": 6, "vfx": 10, "demo": 24}
origin = os.environ.get("WORLD_ORIGIN", "http://127.0.0.1:3127")
bundle = os.environ.get("FANTASY_RENDER_BUNDLE", "/tmp/kf-render.js")
font = ImageFont.truetype("DejaVuSans.ttf", 15)
only = os.environ.get("FANTASY_RENDER_ONLY", "").split()

with sync_playwright() as runner:
    browser = runner.chromium.launch(executable_path="/usr/bin/chromium",
        args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
    for category in sys.argv[1:] or groups:
        page = browser.new_page()
        page.on("console", lambda e: print(e.text, flush=True) if e.text.startswith("captured") else None)
        page.goto(origin + "/api/storage-capabilities")
        page.add_script_tag(path=bundle)
        result = page.evaluate("([category, only]) => captureCreatureFantasy(category, only)", [category, only])
        assert result["size"] == [480, 360]
        assert len(result["frames"]) == (len(only) if only else groups[category])
        photos = []
        for frame in result["frames"]:
            data = base64.b64decode(frame.pop("evidence").split(",")[1])
            photo = Image.open(BytesIO(data)).convert("RGB")
            assert photo.size == (480, 360)
            assert min(sum(high-low for low, high in photo.getextrema()), 400) > 25, frame["id"]
            if category in {"monster", "animal"}:
                assert [c["assetId"] for c in frame["creatures"]] == [frame["id"]], frame
            if category in {"weather", "vfx"}:
                assert [fx["id"] for fx in frame["effects"]] == [frame["id"]], frame
            photos.append(photo)
        if category == "demo":
            assert len({photo.tobytes() for photo in photos}) == len(photos)
            assert all(len(f["creatures"]) == 3 and len(f["effects"]) == 3 for f in result["frames"])
            photos[0].save(root / "demonstration.gif", save_all=True, append_images=photos[1:], duration=140, loop=0)
        else:
            cols = 5 if groups[category] > 8 else 3
            rows = (groups[category] + cols - 1) // cols
            sheet_path = root / f"{category}-sheet.webp"
            data_path = root / f"{category}-renders.json"
            previous = json.loads(data_path.read_text()) if only else None
            order = [f["id"] for f in (previous or result)["frames"]]
            sheet = Image.open(sheet_path).convert("RGB") if only else Image.new("RGB", (cols*240, rows*207), "#202026")
            draw = ImageDraw.Draw(sheet)
            for frame, photo in zip(result["frames"], photos):
                index = order.index(frame["id"])
                x, y = index % cols*240, index // cols*207
                sheet.paste(photo.resize((240, 180), Image.Resampling.LANCZOS),(x,y))
                draw.rectangle((x,y+180,x+239,y+206),fill="#202026")
                draw.text((x+8,y+185), result["labels"][frame["id"]], font=font, fill="#F6DBA5")
                photo.resize((160,120), Image.Resampling.LANCZOS).save(thumbs / (frame["id"] + ".png"))
            sheet.save(sheet_path, quality=93)
            if previous:
                updates = {f["id"]: f for f in result["frames"]}
                result["frames"] = [updates.get(f["id"],f) for f in previous["frames"]]
        (root / f"{category}-renders.json").write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n")
        page.close()
    browser.close()
