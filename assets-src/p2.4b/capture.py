"""Render the collection using the studio R15 rig and production lighting."""
import base64
import io
import json
import os
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

STATIC = Path("public/assets/hair/p2.4b")
DOCS = Path("docs/p2.4b")
MANIFEST = json.loads((STATIC / "manifest.json").read_text())
BATCHES = [MANIFEST["assets"][:6], MANIFEST["assets"][6:12],
           MANIFEST["assets"][12:16], MANIFEST["assets"][16:]]
FONT = ImageFont.truetype("DejaVuSans.ttf", 15)
SMALL = ImageFont.truetype("DejaVuSans.ttf", 13)
SIZE = 224


def frame_images(page, ident, options):
    result = page.evaluate("([id, options]) => captureHair(id, options)", [ident, options])
    assert not result.pop("contextLost")
    frames = [Image.open(io.BytesIO(base64.b64decode(frame.split(",")[1]))).convert("RGB")
              for frame in result.pop("frames")]
    return frames, result


def sheet(rows, destination):
    cols = len(rows[0])
    image = Image.new("RGB", (cols * SIZE, len(rows) * (SIZE + 29)), "#19191f")
    text = ImageDraw.Draw(image)
    for r, row in enumerate(rows):
        for c, (frame, label) in enumerate(row):
            x, y = c * SIZE, r * (SIZE + 29)
            image.paste(frame.resize((SIZE, SIZE)), (x, y))
            text.text((x + 8, y + SIZE + 6), label, font=SMALL, fill="#f4e1aa")
    image.save(destination, "WEBP", quality=92)


with sync_playwright() as runner:
    browser = runner.chromium.launch(executable_path="/usr/bin/chromium",
        args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--num-raster-threads=4"])
    page = browser.new_page()
    page.goto(os.environ.get("HAIR_ORIGIN","http://127.0.0.1:3000") + "/api/storage-capabilities")
    page.add_script_tag(path=os.environ.get("HAIR_RENDER_BUNDLE","/tmp/p24b-render.js"))
    batch_list = [int(i) for i in sys.argv[1:]] or [1,2,3,4,5]
    for number in batch_list:
        rows, stats = [], []
        if number < 5:
            for item in BATCHES[number - 1]:
                frames, sample = frame_images(page, item["id"], {"size": SIZE})
                rows.append(list(zip(frames,[item["code"]+" · "+angle for angle in
                    ["Depan","Belakang","Kiri","Kanan","45°"]])))
                frames[-1].resize((192,192)).save(STATIC / item["thumbnail"], "WEBP", quality=90)
                stats.append({"id":item["id"], **sample})
                print("rendered",item["id"],flush=True)
            sheet(rows,DOCS / f"group-{number}.webp")
            (DOCS / f"group-{number}-metrics.json").write_text(json.dumps(stats,indent=2)+"\n")
        elif number == 7:
            frames, sample = frame_images(page,"hf04",{"size":SIZE})
            original = Image.open(DOCS/"group-2.webp").convert("RGB")
            for col, frame in enumerate(frames):
                original.paste(frame,(col*SIZE,3*(SIZE+29)))
            original.save(DOCS/"group-2.webp","WEBP",quality=92)
            frames[-1].resize((192,192)).save(STATIC/"hf04.webp","WEBP",quality=90)
            stats_file=DOCS/"group-2-metrics.json"
            group_stats=json.loads(stats_file.read_text())
            group_stats[3]={"id":"hf04",**sample}
            stats_file.write_text(json.dumps(group_stats,indent=2)+"\n")
            frame,_=frame_images(page,"hf04",{"size":512,"angles":[45],"pose":True})
            frame[0].save(DOCS/"hf04-closeup.webp","WEBP",quality=95)
            print("HF04 final turntable and close-up captured",flush=True)
        elif number == 6:
            result = page.evaluate("()=>checkHeadMotion()")
            assert len(result) == 20
            (DOCS/"r15-motion.json").write_text(json.dumps(result,indent=2)+"\n")
            print("R15 head anchor verified for 20 × 9",flush=True)
        else:
            colors = ["#17171B","#252329","#303849","#493B36","#654638","#80553E",
                      "#AA805B","#82766D","#C5A36B","#874B39","#B8B9C3","#DEDEE3"]
            variants, _ = frame_images(page, "hm02", {"size":SIZE,"angles":[45],"colors":colors})
            sheet([list(zip(variants[i:i+4],colors[i:i+4])) for i in range(0,12,4)],DOCS/"colors.webp")
            for ident in ["hm01","hf04","hf06","hc03","he04"]:
                frames,_=frame_images(page,ident,{"size":512,"angles":[45],"pose":True})
                frames[0].save(DOCS/f"{ident}-closeup.webp","WEBP",quality=95)
            for shape in MANIFEST["headShapes"]:
                frames,_=frame_images(page,"hf03",{"size":SIZE,"angles":[0,180],"shape":shape,"pose":True})
                rows.append(list(zip(frames,[shape+" · depan",shape+" · belakang"])))
            sheet(rows,DOCS/"head-shapes.webp")
    browser.close()
