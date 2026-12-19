"""Write the review-only catalog. Run after capture.py."""
import hashlib
import json
from pathlib import Path

root = Path("public/assets/prototypes/p2.3a")
skin_hex = {
    "Ivory": "#F5DFC8", "Light Peach": "#EBC8AC", "Natural Beige": "#DDB99A",
    "Warm Beige": "#C99C76", "Golden Tan": "#B58259", "Warm Brown": "#996746",
    "Deep Brown": "#754B35", "Dark Brown": "#54372B",
}
faces = {
    "adult-male": "male_adult", "adult-female": "female_adult",
    "boy": "boy_child", "girl": "girl_child",
}
hair = {
    "npc-swept": {"source": "original prototype", "mount": "HairAnchor, native rig units", "triangles": 53440},
    "npc-layered": {"source": "original prototype", "mount": "HairAnchor, native rig units", "triangles": 82320},
    "kibo-strand": {"source": "char-1797480322252-b4imh", "mount": "externalConfig from the original Kibo profile"},
    "lumi-strand": {"source": "builtin-lumi-standar-utama", "mount": "externalConfig from the original Lumi profile"},
}
asset_paths = [item+".png" for item in faces] + [item+".glb" for item in hair]
manifest = {
    "stage": "P2.3A", "status": "prototype-review-only",
    "head": dict(shape="classic_rounded", width=.82, height=.74, depth=.76, topCurve=.76, cornerRadius=.165),
    "skinPalette": skin_hex,
    "faces": [{"id": item, "texture": item+".png", "bodyType": body, "resolution": [1024,1024]}
              for item, body in faces.items()],
    "hair": [{"id": item, "model": item+".glb", **data} for item, data in hair.items()],
    "sha256": {name: hashlib.sha256((root/name).read_bytes()).hexdigest() for name in asset_paths},
}
(root/"manifest.json").write_text(json.dumps(manifest, indent=2)+"\n")
