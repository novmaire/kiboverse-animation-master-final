"""Raster catalog thumbnails from recipe dimensions and material colors.

Small geometry previews avoid an individual WebGL capture for each item.
"""
import json
import math
from pathlib import Path
import sys

from PIL import Image, ImageDraw, ImageColor, ImageFont

root=Path("public/assets/world/p2.5b/thumbs")
root.mkdir(parents=True,exist_ok=True)
size=(108,80)
font=ImageFont.truetype("DejaVuSans.ttf", 9)

def tint(hex_color,factor):
    color=ImageColor.getrgb(hex_color or "#A5A89A")
    return tuple(min(255,round(channel*factor)) for channel in color)

def project(x,y,z):
    return (x+z*.62,.40*z-.25*x-y*.86)

def vertices(part):
    c,d=part["c"],part["d"]
    return [project(c["x"]+sx*d["x"]/2,c["y"]+sy*d["y"]/2,c["z"]+sz*d["z"]/2)
            for sx,sy,sz in ((-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1))]

for asset in json.load(sys.stdin):
    sky=asset.get("palette",{}).get("skyHex","#B7CBCB")
    image=Image.new("RGB",size,tint(sky,.87))
    draw=ImageDraw.Draw(image)
    draw.rectangle((0,50,108,80),fill="#293038")
    parts=asset["parts"]
    if asset["category"]=="lighting":
        color=asset["lighting"].get("keyColorHex","#FFF4DC")
        for r in range(25,2,-1):
            k=(25-r)/23
            fill=tuple(round(c*(.45+k*.55)) for c in tint(color,1))
            draw.ellipse((54-r,33-r,54+r,33+r),fill=fill)
    elif parts:
        selected=sorted(parts,key=lambda p:p["c"]["z"]-p["c"]["x"]*.62+p["c"]["y"]*.16)
        points=[xy for part in selected for xy in vertices(part)]
        lx,hx=min(x for x,_ in points),max(x for x,_ in points)
        ly,hy=min(y for _,y in points),max(y for _,y in points)
        scale=min(94/max(1,hx-lx),57/max(1,hy-ly))
        def transform(point):
            return (54+(point[0]-(lx+hx)/2)*scale,33+(point[1]-(ly+hy)/2)*scale)
        for p in selected:
            xy=list(map(transform,vertices(p)))
            depth="ellipsoid" in p["kind"] or p["kind"] in ("sphere","cloud","rock","cylinder")
            if depth:
                draw.ellipse((min(x for x,_ in xy),min(y for _,y in xy),max(x for x,_ in xy),max(y for _,y in xy)),
                             fill=tint(p["color"],.92),outline=tint(p["color"],.76))
                continue
            for ids,factor in (((4,5,6,7),.82),((1,5,6,2),.67),((3,2,6,7),1.03)):
                draw.polygon([xy[i] for i in ids],fill=tint(p["color"],factor))
    draw.rectangle((0,66,108,80),fill="#20242B")
    draw.text((4,67),asset["label"][:20],font=font,fill="#F2E4C3")
    image.save(root/(asset["id"]+".png"),optimize=True)
