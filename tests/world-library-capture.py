"""Capture the six full-resolution Smart World Builder production frames."""
import base64
import json
import os
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

folder=Path("docs/p2.5b")
origin=os.environ.get("WORLD_ORIGIN","http://127.0.0.1:3126")
selected=os.environ.get("WORLD_FRAMES","").split()
with sync_playwright() as playwright:
    browser=playwright.chromium.launch(executable_path="/usr/bin/chromium",
        args=["--enable-unsafe-swiftshader","--use-angle=swiftshader"])
    page=browser.new_page()
    page.on("console",lambda msg:print(msg.text,flush=True) if msg.text.startswith("captured") else None)
    page.on("pageerror",lambda error:print(error,flush=True))
    page.goto(origin+"/api/storage-capabilities")
    page.add_script_tag(path="/tmp/p25b-render.js")
    result=page.evaluate("selected=>captureWorld(selected)",selected)
    assert result["size"]==[1080,1920]
    assert result["assets"]==2 and len(result["frames"])==(len(selected) or 6)
    if selected:
        previous=json.loads((folder/"render-results.json").read_text())
        updated={frame["id"]:frame for frame in result["frames"]}
        result["frames"]=[updated.get(frame["id"], frame) for frame in previous["frames"]]
    sheet=Image.new("RGB",(900,1120),"#19191e")
    draw=ImageDraw.Draw(sheet)
    font=ImageFont.truetype("DejaVuSans.ttf",18)
    for index,frame in enumerate(result["frames"]):
        assert len(frame["actors"])==2
        path=folder/(frame["id"]+".webp")
        if "evidence" in frame:
            path.write_bytes(base64.b64decode(frame.pop("evidence").split(",")[1]))
        x=index%3*300
        y=index//3*560
        im=Image.open(path).convert("RGB")
        assert im.size==(1080,1920)
        sheet.paste(im.resize((300,533),Image.Resampling.LANCZOS),(x,y))
        draw.text((x+10,y+535),frame["id"],font=font,fill="#F4DFAD")
    sheet.save(folder/"contact-sheet.webp",quality=92)
    (folder/"render-results.json").write_text(json.dumps(result,indent=2)+"\n")
    browser.close()
