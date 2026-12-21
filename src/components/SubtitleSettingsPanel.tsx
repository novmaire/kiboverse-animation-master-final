import {useState} from 'react';
import {sanitizeSubtitleStyleConfig} from '../studio/episodeStorage';
import { RotateCcw } from 'lucide-react';
import {
  PERMANENT_SUBTITLE_STANDARD,
  type SubtitleStyleConfig,
} from '../types/productionLayout';

interface SubtitleSettingsPanelProps {
  subtitleConfig: SubtitleStyleConfig;
  episodeTitle?: string;
  onChange: (next: SubtitleStyleConfig) => void;
  onResetDefault: () => void;
}

export function SubtitleSettingsPanel({
  subtitleConfig,
  episodeTitle,
  onChange,
  onResetDefault,
}: SubtitleSettingsPanelProps) {
  const [presetError,setPresetError]=useState('');
  const isStandardFinal =
    subtitleConfig.fontFamily === PERMANENT_SUBTITLE_STANDARD.fontFamily &&
    subtitleConfig.fontWeight === PERMANENT_SUBTITLE_STANDARD.fontWeight &&
    subtitleConfig.fontStyle === PERMANENT_SUBTITLE_STANDARD.fontStyle &&
    subtitleConfig.uppercase === PERMANENT_SUBTITLE_STANDARD.uppercase &&
    subtitleConfig.sizePercent === PERMANENT_SUBTITLE_STANDARD.sizePercent &&
    subtitleConfig.positionXPercent === PERMANENT_SUBTITLE_STANDARD.positionXPercent &&
    subtitleConfig.positionYPercent === PERMANENT_SUBTITLE_STANDARD.positionYPercent &&
    subtitleConfig.textColor.toUpperCase() === PERMANENT_SUBTITLE_STANDARD.textColor &&
    subtitleConfig.outlineColor.toUpperCase() === PERMANENT_SUBTITLE_STANDARD.outlineColor &&
    subtitleConfig.outlineWidthPx === PERMANENT_SUBTITLE_STANDARD.outlineWidthPx &&
    !subtitleConfig.shadowEnabled &&
    !subtitleConfig.goldAccentEnabled &&
    subtitleConfig.backgroundOpacity === 0 &&
    subtitleConfig.mode === PERMANENT_SUBTITLE_STANDARD.mode;

  return (
    <div className="px-3.5 py-3 border-t border-[#26262E] bg-[#0E0E13] space-y-3 text-xs">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="text-[11px] text-[#8C8B86]">
          Preset aktif:{' '}
          <span className={isStandardFinal ? 'text-[#4ADE80] font-semibold' : 'text-[#E5B454] font-semibold'}>
            {isStandardFinal ? 'Standar FINAL Permanen' : 'Kustom Episode Ini'}
          </span>
          {episodeTitle ? ` (${episodeTitle})` : ''}
        </div>
        <button
          type="button"
          onClick={onResetDefault}
          className="min-h-[36px] px-2.5 rounded-lg border border-[#26262E] bg-[#131318] text-[11px] font-semibold text-[#F4F3EF] hover:border-[#E5B454] inline-flex items-center gap-1 cursor-pointer"
        >
          <RotateCcw className="w-3 h-3 text-[#E5B454]" />
          Reset ke Standar FINAL
        </button>
      </div>

      {/* Show / Hide Narasi & Dialog */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onChange({ ...subtitleConfig, showNarration: !subtitleConfig.showNarration })}
          className={`min-h-[40px] px-3 rounded-lg border font-semibold cursor-pointer ${
            subtitleConfig.showNarration
              ? 'border-[#E5B454] bg-[#E5B454]/15 text-[#F8F7F4]'
              : 'border-[#26262E] bg-[#131318] text-[#8C8B86]'
          }`}
        >
          Narasi: {subtitleConfig.showNarration ? 'Tampil' : 'Sembunyi'}
        </button>
        <button
          type="button"
          onClick={() => onChange({ ...subtitleConfig, showDialogue: !subtitleConfig.showDialogue })}
          className={`min-h-[40px] px-3 rounded-lg border font-semibold cursor-pointer ${
            subtitleConfig.showDialogue
              ? 'border-[#E5B454] bg-[#E5B454]/15 text-[#F8F7F4]'
              : 'border-[#26262E] bg-[#131318] text-[#8C8B86]'
          }`}
        >
          Dialog: {subtitleConfig.showDialogue ? 'Tampil' : 'Sembunyi'}
        </button>
      </div>

      {/* Font, Weight, Style, Mode */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <label className="space-y-1 text-[11px] text-[#8C8B86]">
          <span>Font</span>
          <select
            value={subtitleConfig.fontFamily}
            onChange={(e) => onChange({ ...subtitleConfig, fontFamily: e.target.value })}
            className="w-full min-h-[38px] px-2 rounded border border-[#26262E] bg-[#131318] text-[#F4F3EF]"
          >
            <option value="Poppins">Poppins</option>
            <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
            <option value="Fraunces">Fraunces</option>
          </select>
        </label>
        <label className="space-y-1 text-[11px] text-[#8C8B86]">
          <span>Weight</span>
          <select
            value={subtitleConfig.fontWeight}
            onChange={(e) => onChange({ ...subtitleConfig, fontWeight: Number(e.target.value) })}
            className="w-full min-h-[38px] px-2 rounded border border-[#26262E] bg-[#131318] text-[#F4F3EF]"
          >
            <option value={800}>800 ExtraBold</option>
            <option value={700}>700 Bold</option>
            <option value={600}>600 SemiBold</option>
          </select>
        </label>
        <label className="space-y-1 text-[11px] text-[#8C8B86]">
          <span>Style</span>
          <select
            value={subtitleConfig.fontStyle}
            onChange={(e) =>
              onChange({
                ...subtitleConfig,
                fontStyle: e.target.value === 'italic' ? 'italic' : 'normal',
              })
            }
            className="w-full min-h-[38px] px-2 rounded border border-[#26262E] bg-[#131318] text-[#F4F3EF]"
          >
            <option value="normal">Tegak (Normal)</option>
            <option value="italic">Italic</option>
          </select>
        </label>
        <label className="space-y-1 text-[11px] text-[#8C8B86]">
          <span>Mode</span>
          <select
            value={subtitleConfig.mode}
            onChange={(e) =>
              onChange({
                ...subtitleConfig,
                mode: e.target.value as SubtitleStyleConfig['mode'],
              })
            }
            className="w-full min-h-[38px] px-2 rounded border border-[#26262E] bg-[#131318] text-[#F4F3EF]"
          >
            <option value="character-by-character">Per karakter (minimal 2 huruf)</option>
            <option value="word-by-word">Per kata</option>
            <option value="line-by-line">Line-by-line (Opsional)</option>
          </select>
        </label>
      </div>

      {/* Size / X / Y Sliders */}
      <div className="rounded-lg border border-[#26262E] bg-[#131318] p-2.5 space-y-2">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-[#8C8B86]">Ukuran Teks (Default 70%)</span>
          <span className="font-mono text-[#F4F3EF]">{subtitleConfig.sizePercent}%</span>
        </div>
        <input
          type="range"
          min={40}
          max={140}
          step={1}
          value={subtitleConfig.sizePercent}
          onChange={(e) => onChange({ ...subtitleConfig, sizePercent: Number(e.target.value) })}
          className="w-full accent-[#E5B454]"
        />

        <div className="grid grid-cols-2 gap-3 pt-1">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[#8C8B86]">Posisi X</span>
              <span className="font-mono text-[#F4F3EF]">{subtitleConfig.positionXPercent}%</span>
            </div>
            <input
              type="range"
              min={15}
              max={85}
              step={1}
              value={subtitleConfig.positionXPercent}
              onChange={(e) =>
                onChange({ ...subtitleConfig, positionXPercent: Number(e.target.value) })
              }
              className="w-full accent-[#E5B454]"
            />
          </div>
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[#8C8B86]">Posisi Y</span>
              <span className="font-mono text-[#F4F3EF]">{subtitleConfig.positionYPercent}%</span>
            </div>
            <input
              type="range"
              min={20}
              max={90}
              step={1}
              value={subtitleConfig.positionYPercent}
              onChange={(e) =>
                onChange({ ...subtitleConfig, positionYPercent: Number(e.target.value) })
              }
              className="w-full accent-[#E5B454]"
            />
          </div>
        </div>
      </div>

      {/* Colors, Outline, Shadow, Background, Spacing, Offset */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <label className="space-y-1 text-[11px] text-[#8C8B86]">
          <span>Warna Teks</span>
          <input
            type="color"
            value={subtitleConfig.textColor}
            onChange={(e) =>
              onChange({ ...subtitleConfig, textColor: e.target.value.toUpperCase() })
            }
            className="w-full min-h-[38px] rounded border border-[#26262E] bg-[#131318] p-1 cursor-pointer"
          />
        </label>
        <label className="space-y-1 text-[11px] text-[#8C8B86]">
          <span>Warna Outline</span>
          <input
            type="color"
            value={subtitleConfig.outlineColor}
            onChange={(e) =>
              onChange({ ...subtitleConfig, outlineColor: e.target.value.toUpperCase() })
            }
            className="w-full min-h-[38px] rounded border border-[#26262E] bg-[#131318] p-1 cursor-pointer"
          />
        </label>
        <label className="space-y-1 text-[11px] text-[#8C8B86]">
          <span>Outer Stroke (px)</span>
          <input
            type="number"
            min={0}
            max={12}
            step={1}
            value={subtitleConfig.outlineWidthPx}
            onChange={(e) =>
              onChange({
                ...subtitleConfig,
                outlineWidthPx: Math.max(0, Math.min(12, Number(e.target.value) || 0)),
              })
            }
            className="w-full min-h-[38px] px-2 rounded border border-[#26262E] bg-[#131318] font-mono text-[#F4F3EF]"
          />
        </label>
        <label className="space-y-1 text-[11px] text-[#8C8B86]">
          <span>Timing Offset (s)</span>
          <input
            type="number"
            min={-5}
            max={5}
            step={0.1}
            value={subtitleConfig.timingOffsetSec}
            onChange={(e) =>
              onChange({
                ...subtitleConfig,
                timingOffsetSec: Math.max(-5, Math.min(5, Number(e.target.value) || 0)),
              })
            }
            className="w-full min-h-[38px] px-2 rounded border border-[#26262E] bg-[#131318] font-mono text-[#F4F3EF]"
          />
        </label>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => onChange({ ...subtitleConfig, uppercase: !subtitleConfig.uppercase })}
          className={`min-h-[38px] px-2.5 rounded border text-[11px] font-semibold cursor-pointer ${
            subtitleConfig.uppercase
              ? 'border-[#E5B454] text-[#F8F7F4]'
              : 'border-[#26262E] text-[#8C8B86]'
          }`}
        >
          UPPERCASE: {subtitleConfig.uppercase ? 'ON' : 'OFF'}
        </button>
        <button
          type="button"
          onClick={() =>
            onChange({ ...subtitleConfig, shadowEnabled: !subtitleConfig.shadowEnabled })
          }
          className={`min-h-[38px] px-2.5 rounded border text-[11px] font-semibold cursor-pointer ${
            subtitleConfig.shadowEnabled
              ? 'border-[#E5B454] text-[#E5B454]'
              : 'border-[#26262E] text-[#8C8B86]'
          }`}
        >
          Shadow: {subtitleConfig.shadowEnabled ? 'ON' : 'OFF'}
        </button>
        <label className="min-h-[38px] px-2.5 rounded border border-[#26262E] bg-[#131318] flex items-center justify-between gap-2 text-[11px] text-[#8C8B86]">
          <span>Bg Opacity</span>
          <input
            type="number"
            min={0}
            max={1}
            step={0.1}
            value={subtitleConfig.backgroundOpacity}
            onChange={(e) =>
              onChange({
                ...subtitleConfig,
                backgroundOpacity: Math.max(0, Math.min(1, Number(e.target.value) || 0)),
                backgroundColor: Number(e.target.value) > 0 ? '#0B0B0D' : 'transparent',
              })
            }
            className="w-14 bg-transparent font-mono text-right text-[#F4F3EF] focus:outline-none"
          />
        </label>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {([
          ['revealSpeed','Kecepatan huruf',1,.25,4,.05],['maxLines','Jumlah baris',3,1,8,1],
          ['lineSpacing','Spasi baris',1.2,1,2,.05],['maxWidthPercent','Lebar area (%)',84,25,96,1],
          ['safeMarginPercent','Margin aman (%)',5,1,20,1],['textOpacity','Opasitas teks',1,0,1,.05],
          ['shadowOpacity','Opasitas bayangan',.75,0,1,.05],['shadowBlurPx','Blur bayangan (px)',4,0,36,1],
          ['shadowOffsetXPx','Bayangan X (px)',0,-30,30,1],['shadowOffsetYPx','Bayangan Y (px)',4,-30,30,1],
        ] as const).map(([field,label,fallback,min,max,step])=><label key={field} className="grid gap-1 text-[#8C8B86]">
          {label}
          <input type="number" min={min} max={max} step={step} value={subtitleConfig[field]??fallback}
            onChange={event=>onChange({...subtitleConfig,[field]:Math.max(min,Math.min(max,event.target.valueAsNumber||0))})}
            className="w-full min-h-9 rounded border border-[#26262E] bg-[#131318] px-2 text-[#F4F3EF]"/>
        </label>)}
        {(['highlightColor','shadowColor','backgroundColor'] as const).map((field,index)=>
          <label key={field} className="grid gap-1 text-[#8C8B86]">{['Warna highlight','Warna bayangan','Warna latar'][index]}
            <input type="color" value={/^#[0-9a-f]{6}$/i.test(subtitleConfig[field]??'')?subtitleConfig[field]:['#FFFFFF','#000000','#0B0B0D'][index]}
              onChange={event=>onChange({...subtitleConfig,[field]:event.target.value})} className="w-full min-h-9"/>
          </label>)}
        <label className="grid gap-1 text-[#8C8B86]">Rata teks
          <select value={subtitleConfig.alignment??'center'} onChange={event=>onChange({...subtitleConfig,alignment:event.target.value as SubtitleStyleConfig['alignment']})}
            className="min-h-9 rounded border border-[#26262E] bg-[#131318] px-2 text-[#F4F3EF]">
            <option value="left">Kiri</option><option value="center">Tengah</option><option value="right">Kanan</option>
          </select>
        </label>
      </div>
      <div className="flex gap-3 flex-wrap">
        <button type="button" className="text-[#E5B454]" onClick={()=>{
          const url=URL.createObjectURL(new Blob([JSON.stringify(subtitleConfig,null,2)],{type:'application/json'}));
          const link=document.createElement('a');link.href=url;link.download='kiboverse-subtitle-preset.json';link.click();
          window.setTimeout(()=>URL.revokeObjectURL(url),1000);
        }}>Unduh preset JSON</button>
        <label className="cursor-pointer text-[#E5B454]">Impor preset JSON
          <input type="file" accept=".json,application/json" className="sr-only" onChange={async event=>{
            const file=event.target.files?.[0];event.target.value='';if(!file)return;
            try {
              if(file.size>32_000)throw Error('Preset terlalu besar.');
              const raw=JSON.parse(await file.text());
              if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Format preset tidak valid.');
              onChange(sanitizeSubtitleStyleConfig(raw));setPresetError('');
            }catch(error){setPresetError(error instanceof Error?error.message:'Preset tidak dapat dibuka.');}
          }}/>
        </label>
        {presetError&&<span role="alert" className="text-[#F87171]">{presetError}</span>}
      </div>
    </div>
  );
}
