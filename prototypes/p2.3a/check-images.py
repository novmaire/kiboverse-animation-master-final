"""Verify visual outputs and check that the controlled A/B renders differ."""
from pathlib import Path
from PIL import Image, ImageChops

proof = Path("docs/p2.3a")
assets = Path("public/assets/prototypes/p2.3a")
for name, size in {
    "faces": (1280,768), "skin": (1280,768), "expressions": (1280,1472),
    "hair-npc": (1600,768), "hair-kibo": (1600,768), "hair-lumi": (1600,768),
    "body": (960,768), "full-hd": (1080,1920),
}.items():
    with Image.open(proof / (name+".png")) as image:
        assert image.size == size, (name, image.size)
        image.verify()
for name in ["adult-male", "adult-female", "boy", "girl"]:
    with Image.open(assets / (name+".png")) as image:
        assert image.getchannel("A").getextrema() == (0,255)
        assert image.getpixel((0,0))[3] == 0
for name in ["kibo","lumi"]:
    image = Image.open(proof / (f"hair-{name}.png")).convert("RGB")
    changes = []
    for x in range(0,1600,320):
        original = image.crop((x,64,x+320,384))
        prototype = image.crop((x,416,x+320,736))
        diff = ImageChops.difference(original, prototype)
        changed = sum(pixel != (0,0,0) for pixel in diff.getdata())
        assert changed > 500, (name, x, changed)
        changes.append(changed)
    print(name, "pixels changed per camera", changes)
print("8 PNG bukti dan 4 PNG transparan dapat dibaca")
