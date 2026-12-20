"""Capture only revised monsters and the scale comparison with the production WebGL renderer."""
import base64
from io import BytesIO
import json
import os
from pathlib import Path
import sys
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

root = Path("docs/p2.5b/monster-refinement")
thumbs = Path("public/assets/world/p2.5b/thumbs")
origin = os.getenv("WORLD_ORIGIN", "http://127.0.0.1:3127")
bundle = os.getenv("MONSTER_RENDER_BUNDLE", "/workspace/scratch/monster-refinement-render.js")
selected = os.getenv("MONSTER_RENDER_ONLY", "").split()
groups = {"neutral": 10, "cinematic": 10, "scale": 8}
font = ImageFont.truetype("DejaVuSans.ttf", 14)
root.mkdir(parents=True, exist_ok=True)

with sync_playwright() as runner:
    browser = runner.chromium.launch(executable_path="/usr/bin/chromium",
        args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
    for category in sys.argv[1:] or groups:
        page = browser.new_page()
        page.on("console", lambda event: print(event.text, flush=True) if event.text.startswith("captured") else None)
        page.goto(origin + "/api/storage-capabilities")
        page.add_script_tag(path=bundle)
        result = page.evaluate("([category,selected])=>captureMonsterRefinement(category,selected)", [category,selected])
        assert result["size"] == [600,450] and len(result["frames"]) == (len(selected) if selected else groups[category])
        cols = 4 if category == "scale" else 5
        image_path = root / (category+"-sheet.webp")
        data_path = root / (category+"-renders.json")
        previous = json.loads(data_path.read_text()) if selected else None
        order = [frame["id"] for frame in (previous or result)["frames"]]
        sheet = Image.open(image_path).convert("RGB") if selected else Image.new("RGB", (cols*300, 514), "#111117")
        draw = ImageDraw.Draw(sheet)
        for frame in result["frames"]:
            i = order.index(frame["id"])
            assert len(frame["creatures"]) == 1
            if category == "scale":
                assert frame["actors"] == ["char-1797480322252-b4imh"]
            assert not frame["cameraAdjusted"], frame
            photo = Image.open(BytesIO(base64.b64decode(frame.pop("evidence").split(",")[1]))).convert("RGB")
            assert sum(high-low for low,high in photo.getextrema()) > 25
            x, y = i%cols*300, i//cols*257
            sheet.paste(photo.resize((300,225), Image.Resampling.LANCZOS), (x,y))
            draw.rectangle((x,y+225,x+299,y+256),fill="#111117")
            draw.text((x+8,y+231), result["labels"][frame["id"]], font=font, fill="#e9d3a3")
            if category == "neutral":
                photo.resize((160,120), Image.Resampling.LANCZOS).save(thumbs / (frame["id"]+".png"))
        if previous:
            changes = {frame["id"]: frame for frame in result["frames"]}
            result["frames"] = [changes.get(frame["id"],frame) for frame in previous["frames"]]
        sheet.save(image_path, quality=94)
        data_path.write_text(json.dumps(result, ensure_ascii=False, indent=2)+"\n")
        page.close()
    browser.close()
