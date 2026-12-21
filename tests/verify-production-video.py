"""Independently decode the delivered MP4 and measure VO-to-caption alignment."""
import json
from pathlib import Path
import subprocess
import sys

import numpy as np


def run(*args):
    return subprocess.check_output(args)


def mono(path):
    return np.frombuffer(run("ffmpeg","-v","error","-i",str(path),"-vn","-ac","1","-ar","8000","-f","f32le","-"),dtype="<f4")


def frame_series(path, filters, width, height, start=None, span=None):
    seeking=[] if start is None else ["-ss",f"{start:.6f}"]
    duration=[] if span is None else ["-t",str(span)]
    frames=run("ffmpeg","-v","error","-threads","2",*seeking,"-i",str(path),*duration,
               "-an","-filter_threads","2","-vf",filters,"-f","rawvideo","-pix_fmt","gray","-")
    return np.frombuffer(frames,dtype=np.uint8).reshape(-1,height,width)


def best_voice_offset(mix,clip,planned,window=.18,position=.18):
    rate=8000
    reference=clip[int(position*rate):int((position+.95)*rate)].astype(np.float64)
    reference-=reference.mean()
    left=round((planned+position-window)*rate)
    if left<0:
        left=0
    right=round((planned+position+window)*rate)+len(reference)
    candidates=mix[left:right].astype(np.float64)
    dots=np.correlate(candidates,reference,"valid")
    power=np.cumsum(np.concatenate([[0],candidates**2]))
    rms=np.sqrt(np.maximum(power[len(reference):]-power[:-len(reference)],1e-8))
    corr=dots/np.maximum(np.linalg.norm(reference)*rms,1e-8)
    maximum=int(np.argmax(corr))
    return (left+maximum)/rate-position, float(corr[maximum])


def long_test(path):
    data=json.loads(Path("docs/p2.5c3/storyboard-120-detik.json").read_text())
    clip=mono(Path("docs/p2.5c3/vo-narator.wav"))
    mix=mono(path)
    subtitle_crop="crop=850:460:115:1320,scale=170:92,format=gray"
    empty=frame_series(path,subtitle_crop,170,92,0,.034)[0].astype(np.int16)
    checks=[]
    for cue in data["cues"]:
        t=cue["startSec"]
        onset,corr=best_voice_offset(mix,clip,t)
        late_t=max(.8,len(clip)/8000-1.12)
        end_match,end_corr=best_voice_offset(mix,clip,t,position=late_t)
        seek=max(0,(int(t*30)-6)/30)
        frames=frame_series(path,subtitle_crop,170,92,seek,.52)
        reference=frames[0].astype(np.int16)
        deltas=np.abs(frames.astype(np.int16)-reference).mean(axis=(1,2))
        changed=np.flatnonzero(deltas>.10)
        assert len(changed), (t,deltas.tolist())
        visual_time=seek+int(changed[0])/30
        av_ms=round((visual_time-onset)*1000,2)
        last_active=int(cue["endSec"]*30)-1
        first_inactive=last_active+2
        tail=frame_series(path,subtitle_crop,170,92,last_active/30-.001,.11)
        assert len(tail)>2,(cue["id"],len(tail))
        tail_ink=np.abs(tail.astype(np.int16)-empty).mean(axis=(1,2))
        cleared=bool(tail_ink[0]>1.0 and tail_ink[2]<.35)
        checks.append({"plannedSec":t,"voicePlacementSec":round(onset,5),"subtitleFirstVisibleFrameSec":round(visual_time,5),
                       "subtitleMinusVoiceMs":av_ms,"voiceCorrelation":round(corr,3),
                       "latePhraseCorrelation":round(end_corr,3),"latePhraseOffsetMs":round((end_match-t)*1000,2),
                       "subtitleCleared":cleared,"firstInactiveFrameSec":round(first_inactive/30,5)})
        assert corr>.55 and end_corr>.45 and abs(av_ms)<=100 and cleared,(checks[-1],tail_ink.tolist())
    return checks


def demo_test(path):
    folder=Path("docs/p2.5c3")
    storyboard=json.loads((folder/"storyboard-produksi.json").read_text())
    voices=json.loads((folder/"storyboard-produksi-vo.json").read_text())
    mix=mono(path)
    samples=[]
    for cue in storyboard["cues"]:
        planned=cue["startSec"]
        clip=mono(folder/voices[cue["id"]])
        onset,corr=best_voice_offset(mix,clip,planned)
        offset_ms=round((onset-planned)*1000,2)
        assert corr>.55 and abs(offset_ms)<=100, (cue["id"],corr,offset_ms)
        samples.append({"cueId":cue["id"],"speakerId":cue["speakerId"],"plannedSec":planned,
                        "voicePlacementSec":round(onset,5),"offsetMs":offset_ms,"correlation":round(corr,3)})
    return samples


def main():
    target=Path("docs/p2.5c3")
    stem=sys.argv[1]
    path=target/(stem+".mp4")
    probe=json.loads(run("ffprobe","-v","error","-show_format","-show_streams","-of","json",str(path)))
    video=next(s for s in probe["streams"] if s["codec_type"]=="video")
    audio=next(s for s in probe["streams"] if s["codec_type"]=="audio")
    expected=120 if stem=="long" else 17
    assert (video["codec_name"],video["width"],video["height"],video["avg_frame_rate"],video["pix_fmt"])==(
        "h264",1080,1920,"30/1","yuv420p")
    assert (audio["codec_name"],audio["sample_rate"],audio["channels"])==("aac","48000",2)
    assert int(video["nb_frames"])==expected*30
    assert abs(float(audio["duration"])-expected)<.10
    assert abs(float(probe["format"]["duration"])-expected)<.1
    samples=frame_series(path,"scale=24:24,format=gray",24,24)
    black=int(np.count_nonzero(samples.mean(axis=(1,2))<4))
    assert len(samples)==expected*30 and not black
    measured={"width":1080,"height":1920,"fps":30,"videoCodec":"h264","audioCodec":"aac","sampleRate":48000,
              "channels":2,"pixelFormat":video["pix_fmt"],"frames":len(samples),"unplannedBlackFrames":black,
              "videoDurationSec":float(video["duration"]),"audioDurationSec":float(audio["duration"]),
              "fileSizeBytes":path.stat().st_size}
    if stem=="long":
        measured["alignment"]=long_test(path)
        drift=measured["alignment"][-1]["subtitleMinusVoiceMs"]-measured["alignment"][0]["subtitleMinusVoiceMs"]
        measured["endMinusStartDriftMs"]=round(drift,2)
        assert abs(drift)<=100
    elif stem=="demo":
        measured["voiceSamples"]=demo_test(path)
    (target/(stem+"-verification.json")).write_text(json.dumps(measured,indent=2)+"\n")
    print(json.dumps(measured,indent=2))


if __name__=="__main__":
    main()
