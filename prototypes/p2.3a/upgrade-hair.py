"""Add strand-level PBR to copies of the original meshes. Requires Pillow."""
from io import BytesIO
import json
from math import pi, sin, cos, sqrt
from pathlib import Path
from struct import pack, pack_into, unpack_from
from PIL import Image

ROOT = Path("public/assets")
OUT = ROOT / "prototypes/p2.3a"
CHARACTERS = {
    "kibo": "char-1797480322252-b4imh",
    "lumi": "builtin-lumi-standar-utama",
}


def upgrade(name, identity):
    raw = (ROOT / "characters" / identity / "hair.glb").read_bytes()
    json_length, = unpack_from("<I", raw, 12)
    model = json.loads(raw[20:20 + json_length])
    data = bytearray(raw[28 + json_length:])

    def append(payload):
        data.extend(bytes((-len(data)) % 4))
        offset = len(data)
        data.extend(payload)
        views = model["bufferViews"]
        views.append(dict(buffer=0, byteOffset=offset, byteLength=len(payload)))
        return len(views) - 1

    for mesh in model["meshes"]:
        for primitive in mesh["primitives"]:
            attrs = primitive["attributes"]
            if "TEXCOORD_0" in attrs:
                continue
            position = model["accessors"][attrs["POSITION"]]
            view = model["bufferViews"][position["bufferView"]]
            offset = view.get("byteOffset", 0) + position.get("byteOffset", 0)
            uv = bytearray(position["count"] * 8)
            for i in range(position["count"]):
                x, y, z = unpack_from("<fff", data, offset + i * view.get("byteStride", 12))
                u = (x + .32 * z + .055 * sin(y * 7)) * 1.25
                pack_into("<ff", uv, i * 8, u, y * .8)
            attrs["TEXCOORD_0"] = len(model["accessors"])
            model["accessors"].append(dict(
                bufferView=append(uv), componentType=5126, count=position["count"], type="VEC2",
            ))

    normal = Image.new("RGB", (512, 512))
    rough = Image.new("RGB", normal.size)
    for y in range(512):
        for x in range(512):
            u, v = x / 512, y / 512
            flow = 2*pi*(u*47 + .28*sin(2*pi*v) + .13*sin(2*pi*(3*v+u*2)))
            slope = .38*cos(flow) + .12*cos(2*flow + sin(2*pi*v))
            ny = .055*cos(flow)*cos(2*pi*v)
            length = sqrt(1+slope*slope+ny*ny)
            normal.putpixel((x,y), tuple(round(127.5*(1+w/length)) for w in (slope,ny,1)))
            r = round((.54 if name == "kibo" else .47)*255 + 24*sin(flow) + 15*sin(2*pi*(u*9+v)))
            rough.putpixel((x,y), (255,r,0))
    for image, key in [(normal,"normal"),(rough,"roughness")]:
        buf = BytesIO()
        image.save(buf, "PNG")
        images = model.setdefault("images", [])
        images.append(dict(bufferView=append(buf.getvalue()), mimeType="image/png", name=key))
        textures = model.setdefault("textures", [])
        textures.append(dict(source=len(images)-1))
        for material in model["materials"]:
            if key == "normal":
                material["normalTexture"] = dict(index=len(textures)-1, scale=.53)
            else:
                pbr = material["pbrMetallicRoughness"]
                pbr["metallicRoughnessTexture"] = dict(index=len(textures)-1)
                pbr["roughnessFactor"] = 1
    data.extend(bytes((-len(data)) % 4))
    model["buffers"][0]["byteLength"] = len(data)
    metadata = json.dumps(model, separators=(",", ":")).encode()
    metadata += b" " * ((-len(metadata)) % 4)
    (OUT / f"{name}-strand.glb").write_bytes(
        pack("<4sII", b"glTF", 2, 28+len(metadata)+len(data))
        + pack("<I4s", len(metadata), b"JSON") + metadata
        + pack("<I4s", len(data), b"BIN\0") + data
    )


for character, character_id in CHARACTERS.items():
    upgrade(character, character_id)
