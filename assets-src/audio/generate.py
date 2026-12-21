"""Generate the original KIBOVERSE audio collection as portable PCM WAV assets."""
from hashlib import sha256
import json
from pathlib import Path
import re
import wave

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public/assets/audio"
RATE = 24000
TAU = 2 * np.pi
SFX_EXTRA = {
    "sfx_alarm": "Alarm", "sfx_langkah_kayu": "Langkah di kayu",
    "sfx_langkah_kerikil": "Langkah di kerikil", "sfx_ambil_benda": "Benda diambil",
    "sfx_benda_jatuh": "Benda jatuh", "sfx_mesin": "Mesin", "sfx_uang": "Uang",
    "sfx_percikan_air": "Percikan air", "sfx_angin": "Angin", "sfx_petir": "Petir",
    "sfx_monster": "Monster", "sfx_portal": "Portal", "sfx_teleport": "Teleportasi",
    "sfx_scale": "Perubahan ukuran", "sfx_magic": "Efek fantasi",
    "sfx_whoosh": "Whoosh", "sfx_impact": "Impact", "sfx_comedy": "Komedi",
    "sfx_surprise": "Kejutan", "sfx_plot_twist": "Plot twist",
}
AMBIENCE = [
    ("kamar", "Kamar tidur", 0), ("rumah", "Rumah", 1), ("perumahan", "Perumahan", 2),
    ("jalan", "Jalan raya", 3), ("kota", "Pusat kota", 4), ("kantor", "Kantor", 5),
    ("sekolah", "Sekolah", 6), ("toko", "Pertokoan", 7), ("mal", "Pusat perbelanjaan", 8),
    ("restoran", "Restoran", 9), ("taman", "Taman", 10), ("hutan", "Hutan", 11),
    ("hujan", "Hujan", 12), ("malam", "Malam hari", 13), ("fantasi", "Lingkungan fantasi", 14),
]
MUSIC = {
    "comedyLight": (114, 60, [0, 5, 7, 0], [0, 7, 4, 9, 7, 4, 2, 0], 1),
    "comedyAbsurd": (126, 55, [0, 3, 6, 1], [0, 8, 3, 11, 6, 2, 10, 1], 2),
    "sliceOfLife": (88, 57, [0, 5, 2, 7], [0, 4, 7, 11, 9, 7, 4, 2], 0),
    "dramaLight": (67, 57, [0, 5, 8, 3], [0, 3, 7, 10, 8, 5, 3, 2], 0),
    "romance": (74, 60, [0, 9, 5, 7], [7, 11, 12, 9, 7, 4, 2, 7], 1),
    "mystery": (81, 50, [0, 6, 3, 1], [0, 12, 6, 4, 1, 13, 8, 6], 2),
    "tension": (112, 45, [0, 1, 0, 6], [0, 0, 7, 0, 1, 0, 8, 5], 3),
    "suspense": (72, 46, [0, 3, 1, 6], [0, 1, 0, 8, 7, 6, 8, 1], 3),
    "surprise": (102, 51, [0, 8, 1, 6], [0, 3, 10, 15, 6, 9, 1, 0], 2),
    "relaxedCheerful": (114, 62, [0, 7, 9, 5], [7, 9, 12, 11, 7, 9, 4, 7], 0),
    "fantasy": (75, 55, [0, 4, 9, 7], [0, 12, 14, 19, 16, 9, 11, 7], 2),
    "adventure": (116, 50, [0, 8, 3, 10], [0, 7, 12, 10, 15, 12, 7, 5], 1),
    "cinematic": (66, 48, [0, 8, 3, 10], [12, 15, 19, 22, 20, 15, 14, 12], 3),
}

def clock(seconds):
    return np.arange(round(seconds * RATE)) / RATE

def frequency(midi):
    return 440 * 2 ** ((midi - 69) / 12)

def tone(t, hz, duration, color=0):
    weights = [(0.15, 0.22, 0.04), (0.06, 0.28, 0.08), (0.37, 0.03, 0.19), (0.19, 0.32, 0.17)][color]
    attack = min(.075, duration / 5)
    env = np.minimum(t / attack, 1) * np.minimum((duration - t) / attack, 1) * np.exp(-t / (duration * .49))
    fundamental = np.sin(TAU * hz * t)
    partials = sum(gain * np.sin(TAU * hz * partial * t) for partial, gain in zip([2, 3.004, 4.01], weights))
    return (fundamental + partials) * env

def music(recipe):
    bpm, key, roots, melody, color = recipe
    beat = 60 / bpm
    out = np.zeros(round(16 * beat * RATE))
    def add(at, duration, pitch, gain, timbre):
        start = round(at * beat * RATE)
        values = gain * tone(clock(duration * beat), frequency(pitch), duration * beat, timbre)
        np.add.at(out, (start + np.arange(len(values))) % len(out), values)
    minor = color in (2, 3)
    for bar, root in enumerate(roots):
        for pitch in [0, 3 if minor else 4, 7, 12]:
            add(bar * 4, 3.8, key + root + pitch - 12, .067, color)
        for step in range(8):
            interval = melody[(step + bar * 2) % len(melody)]
            add(bar * 4 + step * .5, .66 if step % 3 == 0 else .34, key + root + interval, .135, color)
        for step in (0, 2, 3.5):
            add(bar * 4 + step, .42, key + root - 24 + (7 if step == 2 else 0), .081, 0)
    return out + np.roll(out, int(RATE * .163)) * .105 + np.roll(out, int(RATE * .229)) * .055

def noise(t, rng, cutoff, low=0):
    values = rng.normal(0, 1, len(t))
    f = np.fft.rfftfreq(len(t), 1 / RATE)
    shaped = np.fft.rfft(values) / np.sqrt(1 + (f / cutoff) ** 4)
    if low:
        shaped *= np.minimum(1, (f / low) ** 2)
    values = np.fft.irfft(shaped, n=len(t))
    return values / max(.001, np.std(values))

def ambience(index, rng):
    t = clock(8)
    indoor = index in [0, 1, 5, 6, 7, 8, 9]
    cutoff = [120, 160, 310, 460, 530, 240, 690, 550, 950, 1100, 560, 850, 2800, 1050, 350][index]
    bed = noise(t, rng, cutoff, 46 if indoor else 95) * (.047 if indoor else .081)
    hz = [60, 70, 90, 80, 72, 60, 96, 72, 110, 85, 92, 68, 105, 84, 144][index]
    bed += .044 * np.sin(TAU * hz * t) * (.8 + .2 * np.cos(TAU * (1 + index % 3) * t / 8))
    if index in (2, 10, 11, 13, 14):
        for at in (1.13, 3.02, 5.61):
            dt = np.maximum(t-at-index*.022, 0)
            pitch = 450 + index*91
            bed += np.sin(TAU * (pitch*dt + 390*dt*dt)) * .09 * (1-np.exp(-dt*60)) * np.exp(-dt*13)
    return bed

def effect(key, index, rng):
    duration = 2.6 if any(x in key for x in ('hujan','petir','mesin','portal','angin','kendaraan')) else (
        1.75 if any(x in key for x in ('alarm','monst','twist','lonceng','bel_','magic','komedi','comedy')) else .42+(index%5)*.12)
    t = clock(duration)
    hz = 120 + (index*113)%940
    body = np.zeros(len(t))
    if any(x in key for x in ('notif','pesan','bel_','lonceng','alarm','kasir','uang','denting','kunci','klakson')):
        for k, at in enumerate(np.linspace(.012, duration*.72, 4 if 'alarm' in key else 2)):
            dt = np.maximum(t-at,0)
            body += (.37*np.sin(TAU * hz * (1+k*.18)*dt)+.16*np.sin(TAU*hz*2.73*dt))*(1-np.exp(-dt*260))*np.exp(-dt/(duration*.18))
    elif any(x in key for x in ('portal','teleport','scale','magic','whoosh','surprise','comedy','twist','burung','monster','mesin')):
        direction = -1 if any(x in key for x in ('monster','twist','surprise')) else 1
        env = np.sin(np.pi*t/duration)**.85
        base = hz * (.36 if 'monster' in key else 1)
        phase = TAU * (base*t+direction*base*.45*t*t/duration)
        body = env*(.4*np.sin(phase)+.13*np.sin(phase*1.497)+.28*noise(t,rng,1020,240))*(.79+.21*np.sin(TAU*8*t))
    else:
        cutoff = 3400 if any(x in key for x in ('keyboard','kertas','hujan','percikan','kerikil','ketik','tetes')) else 600+index*39
        texture = noise(t,rng,cutoff,105)
        taps = 5 if any(x in key for x in ('ketik','ketukan','hujan','kerikil')) else 2
        for k, at in enumerate(np.linspace(.006,duration*.67,taps)):
            dt = np.maximum(t-at,0)
            pulse = (1-np.exp(-dt*250))*np.exp(-dt/(duration*(.24 if duration>1 else .09)))
            body += pulse*(.37*texture+.38*np.sin(TAU * min(360,hz) * (1-.08*k)*dt))
    return body

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    source=(ROOT/"src/studio/audioCatalog.ts").read_text()
    bgm_labels=dict(re.findall(r"id: '([A-Za-z]+)',\s+label: '([^']+)'",source))
    effects=dict(re.findall(r"id: '(sfx_[a-z_]+)'.*?label: '([^']+)'",source))
    effects.update(SFX_EXTRA)
    manifest={}
    for kind, items in [
        ("bgm", [(key,bgm_labels.get(key,key),music(recipe)) for key,recipe in MUSIC.items()]),
        ("sfx", [(key,label,effect(key,i,np.random.default_rng(4021+i))) for i,(key,label) in enumerate(effects.items())]),
        ("ambience", [("amb_"+key,label,ambience(i,np.random.default_rng(6105+i))) for key,label,i in AMBIENCE]),
    ]:
        for key,label,signal in items:
            if kind=="sfx":
                fade=min(320,len(signal)//3)
                signal[:fade]*=np.linspace(0,1,fade);signal[-fade:]*=np.linspace(1,0,fade)
            level={"bgm":.69,"sfx":.76,"ambience":.42}[kind]
            frames=np.round(signal*level/max(.001,np.max(np.abs(signal)))*32767).astype("<i2")
            filename=key+".wav"
            with wave.open(str(OUT/filename),"wb") as output:
                output.setparams((1,2,RATE,len(frames),"NONE",""))
                output.writeframes(frames.tobytes())
            contents=(OUT/filename).read_bytes()
            manifest[key]={"id":key,"kind":kind,"label":label,"fileName":filename,"durationSec":len(frames)/RATE,
                "sampleRate":RATE,"channels":1,"byteLength":len(contents),"sha256":sha256(contents).hexdigest(),
                "license":"CC0-1.0","source":"Original procedural synthesis, assets-src/audio/generate.py"}
    (OUT/"catalog.json").write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n")

if __name__=="__main__":
    main()
