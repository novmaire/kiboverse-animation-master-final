"""Capture the actual KIBOVERSE production stage and assemble the P2.5C.2 review."""
import argparse
import base64
from io import BytesIO
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright


def report(mode, only):
    target = Path("docs/p2.5c2")
    bundle = os.getenv("CINEMATIC_RENDER_BUNDLE", "/workspace/scratch/p25c2-render.js")
    origin = os.getenv("WORLD_ORIGIN", "http://127.0.0.1:3128")
    scene_titles = {
        "a": ("Kontak kasur", "Kontak alarm", "Duduk", "Berjalan keluar"),
        "b": ("Ambil ponsel", "Gunakan ponsel", "Serah terima", "Lumi memegang"),
        "c": ("Masuk pikap", "Duduk saat bergerak", "Lift", "Eskalator"),
        "d": ("Kaki dan sayap", "Lintasan ikan", "Langkah monster", "Pelacakan"),
        "e": ("Ukuran awal", "Portal dan levitasi", "Ukuran membesar", "Bayangan terpisah"),
    }
    tempdir = Path(tempfile.mkdtemp(prefix="kiboverse-cinematic-"))
    sizes, metadata, captured, contact = [], {}, [], []
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path="/usr/bin/chromium",
                args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
            for group in only:
                page = browser.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=1)
                page.on("console", lambda event: print(event.text,flush=True)
                    if event.text.startswith("captured") and "video" not in event.text else None)
                page.goto(origin + "/api/storage-capabilities")
                page.add_script_tag(path=bundle)
                capabilities = page.evaluate("""() => {
                    const gl=document.createElement('canvas').getContext('webgl2');
                    if (!gl) return {webgl2:false};
                    const ext=gl.getExtension('WEBGL_debug_renderer_info');
                    const data={webgl2:true,renderer:ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)};
                    gl.getExtension('WEBGL_lose_context')?.loseContext();
                    return data;
                }""")
                result = page.evaluate("args => renderCinematicSystems(...args)", [group, "review" if mode=="review" else "final"])
                sizes.append(result["size"])
                for frame in result["frames"]:
                    encoded = frame.pop("evidence").split(",")[1]
                    photo = Image.open(BytesIO(base64.b64decode(encoded))).convert("RGB")
                    assert photo.size == (288,512)
                    assert sum(high-low for low,high in photo.getextrema()) > 58
                    if frame["id"].startswith("video"):
                        file = tempdir / f"{len(captured):04d}.png"
                        photo.save(file)
                        captured.append(file)
                    else:
                        contact.append((photo,group,int(frame["id"][-1])-1,frame["time"]))
                metadata[group] = result
                print(group, "frames", len(result["frames"]), flush=True)
                page.close()
            browser.close()
        assert all(size == [288,512] for size in sizes)
        width, height, label = 212, 377, 30
        sheet = Image.new("RGB",(width * 4, (height+label)*len(only)), "#15151c")
        draw = ImageDraw.Draw(sheet)
        font=ImageFont.truetype("DejaVuSans.ttf",13)
        for index,(photo,group,col,t) in enumerate(contact):
            xy=(col*width,(index//4)*(height+label))
            sheet.paste(photo.resize((width,height),Image.Resampling.LANCZOS),xy)
            draw.text((xy[0]+8,xy[1]+height+7),f"{group.upper()}{col+1} · {scene_titles[group][col]} · {t:.2f}s",
                fill="#ecdbb8",font=font)
        if mode=="final":
            assert len(only)==5 and 120<=len(captured)<=200
            output = target / "demonstrasi-renderer.mp4"
            subprocess.run(["ffmpeg","-v","error","-y","-framerate","6","-i",str(tempdir/"%04d.png"),
                "-c:v","libx264","-preset","medium","-threads","2","-crf","18","-pix_fmt","yuv420p","-movflags","+faststart",str(output)],check=True)
            sheet.save(target/"contact-sheet.webp",quality=94)
            (target/"render-results.json").write_text(json.dumps({"browser":capabilities,"size":sizes[0],
                "videoFrames":len(captured),"videoDurationSec":len(captured)/6,"samples":metadata},ensure_ascii=False,indent=2)+"\n")
        elif mode=="replace-c":
            output = target / "demonstrasi-renderer.mp4"
            old = json.loads((target/"render-results.json").read_text())
            clip = tempdir / "transportasi.mp4"
            merged = tempdir / "merged.mp4"
            durations = {key:sum(frame["id"].startswith("video") for frame in value["frames"])
                         for key,value in old["samples"].items()}
            prefix = durations["a"] + durations["b"]
            suffix = prefix + durations["c"]
            subprocess.run(["ffmpeg","-v","error","-y","-framerate","6","-i",str(tempdir/"%04d.png"),
                "-c:v","libx264","-crf","17","-pix_fmt","yuv420p","-threads","2",str(clip)],check=True)
            command = (f"[0:v]split[a][b];[a]trim=end_frame={prefix},setpts=PTS-STARTPTS[p];"
                       f"[b]trim=start_frame={suffix},setpts=PTS-STARTPTS[s];"
                       "[1:v]setpts=PTS-STARTPTS[r];[p][r][s]concat=n=3:v=1:a=0,setpts=N/(6*TB)[v]")
            subprocess.run(["ffmpeg","-v","error","-y","-i",str(output),"-i",str(clip),"-filter_complex",command,
                "-map","[v]","-r","6","-c:v","libx264","-crf","17","-pix_fmt","yuv420p","-threads","2","-movflags","+faststart",
                str(merged)],check=True)
            review = Image.open(target/"contact-sheet.webp").convert("RGB")
            review.paste(sheet,(0,(height+label)*2))
            review.save(target/"contact-sheet.webp",quality=94)
            shutil.copyfile(merged,output)
            old["samples"]["c"] = metadata["c"]
            old["videoFrames"] = old["videoFrames"] - durations["c"] + len(captured)
            old["videoDurationSec"] = old["videoFrames"] / 6
            (target/"render-results.json").write_text(json.dumps(old,ensure_ascii=False,indent=2)+"\n")
        else:
            sheet.save(Path("/workspace/scratch")/("p25c2-review-"+only+".webp"),quality=90)
    finally:
        shutil.rmtree(tempdir)


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--review",choices=list("abcde"))
    parser.add_argument("--replace-transport",action="store_true")
    args=parser.parse_args()
    if args.replace_transport:
        report("replace-c","c")
    else:
        report("review" if args.review else "final",args.review or "abcde")
