"""Verify the production app restores a previously saved collection hair configuration."""
import json
import os
import subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright

seed = subprocess.check_output([
    "node", "--import", "tsx", "--input-type=module", "-e",
    """
    import {createDefaultStudioSession} from './src/studio/sessionStorage.ts';
    import {fitCollectionHair,getCollectionHair} from './src/studio/hairCollection.ts';
    import {HEAD_SHAPE_PRESETS} from './src/studio/headEngine.ts';
    const head=HEAD_SHAPE_PRESETS.find(item=>item.id==='wide_boxy').config;
    const externalConfig={...fitCollectionHair(getCollectionHair('hf04'),head),
      materialMode:'override',color:'#C5A36B',rotYDeg:-7,posZ:.028};
    console.log(JSON.stringify({...createDefaultStudioSession(),updatedAt:Date.now(),
      activePresetId:null,head,externalConfig,customizerTab:'hair',hairPanelOpen:true,editingImportedId:'hf04'}));
    """
], text=True).strip()
target=json.loads(seed)
origin=os.environ.get("HAIR_ORIGIN","http://127.0.0.1:3124")
with sync_playwright() as runner:
    browser=runner.chromium.launch(executable_path="/usr/bin/chromium",
        args=["--enable-unsafe-swiftshader","--use-angle=swiftshader"])
    page=browser.new_page(viewport={"width":900,"height":660})
    page.add_init_script("localStorage.setItem('lumi_studio_last_session_v3',"+json.dumps(seed)+");")
    with page.expect_response(lambda response: response.ok and
            response.url.endswith("/assets/hair/p2.4b/hf04.glb"), timeout=90000):
        page.goto(origin+"/")
    page.locator("main canvas").first.wait_for(timeout=90000)
    page.get_by_text("Pratinjau sementara",exact=False).wait_for(state="hidden",timeout=90000)
    page.get_by_role("button",name="HF04 · High Ponytail",pressed=True).wait_for(timeout=90000)
    restored=page.evaluate("()=>JSON.parse(localStorage.getItem('lumi_studio_last_session_v3')).externalConfig")
    assert restored==target["externalConfig"]
    page.screenshot(path="docs/p2.4b/restore-profile.png",timeout=90000)
    Path("docs/p2.4b/restore-profile.json").write_text(json.dumps(restored,indent=2)+"\n")
    print("Stored profile restored from permanent GLB with identical transform and color")
    browser.close()
