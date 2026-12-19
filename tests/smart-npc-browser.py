"""Production HTTP and real Smart NPC export render in Chromium."""
import base64
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

origin = os.environ.get("NPC_TEST_ORIGIN", "http://127.0.0.1:3124")
out = Path("docs/p2.4")
with sync_playwright() as w:
    browser = w.chromium.launch(executable_path="/usr/bin/chromium",
        args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
    page = browser.new_page(viewport={"width": 1366, "height": 1040})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    response = page.request.get(origin+"/api/permanent-characters/list")
    assert response.ok
    entries = response.json()["characters"]
    ids = [entry["id"] for entry in entries if entry["id"].startswith("npc-p24-") and entry["assetIntegrity"]["verified"]]
    assert len(ids) == 4, ids
    if os.environ.get("NPC_LIBRARY_ONLY") != "1":
        page.goto(origin+"/api/storage-capabilities")
        page.add_script_tag(path="/tmp/p24-render.js")
        result = page.evaluate("()=>reviewSmartNpc()")
        assert not result["contextLost"] and result["actors"] == 4
        assert not result["missing"], result["missing"]
        assert all(len(shot)==4 for shot in result["visible"]), result["visible"]
        assert result["visible"][0] == result["visible"][1]
        for name, data in result.pop("frames").items():
            (out/(name+".png")).write_bytes(base64.b64decode(data.split(",")[1]))
        (out/"browser-result.json").write_text(json.dumps(result, indent=2)+"\n")
        print("Render",result,flush=True)
    if os.environ.get("NPC_RENDER_ONLY") == "1":
        browser.close()
        raise SystemExit(0)
    page.goto(origin+"/")
    page.locator("canvas").first.wait_for(timeout=60000)
    page.get_by_text("Memulihkan sesi terakhir...", exact=True).wait_for(state="hidden",timeout=60000)
    page.get_by_text("Pratinjau sementara", exact=False).wait_for(state="hidden",timeout=60000)
    page.get_by_role("button", name="Karakter", exact=True).last.click(timeout=60000)
    for text in ["NPC · Laki-laki dewasa","NPC · Perempuan dewasa","NPC · Anak laki-laki","NPC · Anak perempuan"]:
        page.get_by_text(text,exact=True).first.wait_for(timeout=60000)
    photo = page.get_by_role("img", name="NPC · Laki-laki dewasa", exact=True).last
    photo.locator("..").click(timeout=60000)
    photo.locator("..").get_by_text("Aktif", exact=True).wait_for(timeout=60000)
    page.get_by_text("NPC · Anak perempuan", exact=True).last.scroll_into_view_if_needed(timeout=60000)
    page.evaluate("()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))")
    page.screenshot(path=str(out/"character-library.png"),timeout=90000)
    assert not errors, errors
    print("Character Library: empat kartu NPC terverifikasi",flush=True)
    browser.close()
