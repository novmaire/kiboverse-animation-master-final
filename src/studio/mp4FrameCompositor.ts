import type {
  CoverDraftState,
  KiboverseEpisodeRecord,
  SubtitleStyleConfig,
} from '../types/productionLayout';
import {
  SUBTITLE_CANVAS_HEIGHT,
  SUBTITLE_CANVAS_WIDTH,
  resolveActiveSubtitleCueAndChunk,
  splitSubtitleGraphemes,
  measureSubtitleTextWidthPx,
  wrapSubtitleText,
} from './subtitleEngine';
import { stripLegacy2dReferences } from './socialCaptionGenerator';

export interface Mp4FrameOverlayOptions {
  includeWatermark: boolean;
  includeStoryTitleOverlay: boolean;
}

export interface CanvasLumaSampleResult {
  meanLuma: number;
  maxLuma: number;
  nonBlackRatio: number;
  isLikelyBlack: boolean;
}

let fontsWarmPromise: Promise<void> | null = null;

/**
 * Waits for locally bundled Kiboverse fonts (Poppins 800, JetBrains Mono 600, Fraunces 700,
 * Plus Jakarta Sans 700) to finish loading into document.fonts before 2D frame compositing.
 */
export async function ensureLocalExportFontsLoaded(timeoutMs = 8000): Promise<{
  poppins800Ready: boolean;
  mono600Ready: boolean;
  frauncesReady: boolean;
}> {
  if (typeof document === 'undefined' || !('fonts' in document)) {
    return { poppins800Ready: false, mono600Ready: false, frauncesReady: false };
  }

  if (!fontsWarmPromise) {
    fontsWarmPromise = (async () => {
      try {
        await Promise.race([
          Promise.allSettled([
            document.fonts.load('normal 800 59px "Poppins"', 'DI DUNIA INI ADA ATURAN ANEH'),
            document.fonts.load('italic 800 59px "Poppins"', 'DIALOG'),
            document.fonts.load('600 32px "JetBrains Mono"', '@kiboverse'),
            document.fonts.load('600 76px "Fraunces"', 'Judul Cerita'),
            document.fonts.load('700 76px "Fraunces"', 'Judul Cerita'),
            document.fonts.load('700 40px "Plus Jakarta Sans"', 'Subjudul Episode'),
            document.fonts.ready,
          ]),
          new Promise<void>((resolve) => window.setTimeout(resolve, timeoutMs)),
        ]);
      } catch {
        // Ignore non-fatal font loading warnings; fallback measurement below reports status honestly
      }
    })();
  }

  await fontsWarmPromise;

  const faces = Array.from(document.fonts);
  const fontIsReady = (family: string, weight: string, sample: string) =>
    faces.some(face => face.family.replace(/^['"]|['"]$/g, '') === family &&
      face.weight === weight && face.style === 'normal' && face.status === 'loaded') &&
    document.fonts.check(`${weight} 32px "${family}"`, sample);

  return {
    poppins800Ready: fontIsReady('Poppins', '800', 'AB'),
    mono600Ready: fontIsReady('JetBrains Mono', '600', '@kiboverse'),
    frauncesReady: fontIsReady('Fraunces', '700', 'Ab'),
  };
}

function drawCenteredTextWithLetterSpacing(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  centerY: number,
  letterSpacingPx: number,
  mode: 'stroke' | 'fill'
): void {
  if (!text) return;
  const spacing = Number.isFinite(letterSpacingPx) ? letterSpacingPx : 0;
  if (Math.abs(spacing) < 0.05 || text.length <= 1) {
    if (mode === 'stroke') {
      ctx.strokeText(text, centerX, centerY);
    } else {
      ctx.fillText(text, centerX, centerY);
    }
    return;
  }

  const chars = splitSubtitleGraphemes(text);
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalWidth =
    widths.reduce((acc, w) => acc + w, 0) + spacing * Math.max(0, chars.length - 1);
  let cursorX = centerX - totalWidth * 0.5;
  const prevAlign = ctx.textAlign;
  ctx.textAlign = 'left';
  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];
    if (mode === 'stroke') {
      ctx.strokeText(ch, cursorX, centerY);
    } else {
      ctx.fillText(ch, cursorX, centerY);
    }
    cursorX += widths[i] + spacing;
  }
  ctx.textAlign = prevAlign;
}

export function drawSubtitleOverlay2D(
  ctx: CanvasRenderingContext2D,
  episode: KiboverseEpisodeRecord,
  timeSec: number,
  styleOverride?: SubtitleStyleConfig
): { displayText: string; chunkIndex: number } {
  const style = styleOverride ?? episode.subtitleConfig;
  const resolved = resolveActiveSubtitleCueAndChunk(episode.cues, timeSec, style);
  const subText = resolved.displayText;
  if (!subText) {
    return { displayText: '', chunkIndex: resolved.chunkIndex };
  }

  const safeX=SUBTITLE_CANVAS_WIDTH*(style.safeMarginPercent??5)/100;
  const safeY=SUBTITLE_CANVAS_HEIGHT*(style.safeMarginPercent??5)/100;
  const areaWidth=Math.min(SUBTITLE_CANVAS_WIDTH-2*safeX,SUBTITLE_CANVAS_WIDTH*(style.maxWidthPercent??84)/100);
  const fontPx=resolved.fittedFontPx;
  const lines=style.mode==='character-by-character'?wrapSubtitleText(subText,fontPx,style,areaWidth-24):[subText];
  const measured=Math.max(...lines.map(line=>measureSubtitleTextWidthPx(line,fontPx,style)),1);
  const font=Math.min(fontPx,fontPx*(areaWidth-24)/measured);
  const width=Math.min(areaWidth,measured*font/fontPx+24);
  const lineHeight=font*(style.lineSpacing??1.2);
  const height=Math.min(SUBTITLE_CANVAS_HEIGHT-2*safeY,lineHeight*lines.length+16);
  const fit=(value:number,min:number,max:number)=>Math.max(min,Math.min(max,value));
  const x=fit(SUBTITLE_CANVAS_WIDTH*style.positionXPercent/100,safeX+width/2,SUBTITLE_CANVAS_WIDTH-safeX-width/2);
  const y=fit(SUBTITLE_CANVAS_HEIGHT*style.positionYPercent/100,safeY+height/2,SUBTITLE_CANVAS_HEIGHT-safeY-height/2);

  ctx.save();
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  if(style.backgroundOpacity>0){
    ctx.globalAlpha=style.backgroundOpacity;
    ctx.fillStyle=style.backgroundColor==='transparent'?'#0B0B0D':style.backgroundColor;
    ctx.fillRect(x-width/2,y-height/2,width,height);
  }
  ctx.globalAlpha=style.textOpacity??1;
  ctx.font=`${style.fontStyle} ${style.fontWeight} ${font}px "${style.fontFamily}", sans-serif`;
  ctx.fillStyle=style.goldAccentEnabled?'#F6C453':style.textColor;
  ctx.strokeStyle=style.outlineColor;
  ctx.lineWidth=style.outlineWidthPx*2;
  ctx.lineJoin='round';
  if(style.shadowEnabled){
    const hex=style.shadowColor??'#000000';
    ctx.shadowColor=hex+Math.round((style.shadowOpacity??.75)*255).toString(16).padStart(2,'0');
    ctx.shadowBlur=style.shadowBlurPx??4;
    ctx.shadowOffsetX=style.shadowOffsetXPx??0;
    ctx.shadowOffsetY=style.shadowOffsetYPx??4;
  }
  let highlightRemaining=resolved.highlightText?.trim().length??0;
  const highlightedLines=new Map<number,number>();
  for(let i=lines.length-1;i>=0&&highlightRemaining>0;i--){
    highlightedLines.set(i,Math.min(highlightRemaining,lines[i].length));
    highlightRemaining-=lines[i].length;
  }
  lines.forEach((line,index)=>{
    const lineWidth=measureSubtitleTextWidthPx(line,font,style);
    const lineX=style.alignment==='left'?x-width/2+12+lineWidth/2:
      style.alignment==='right'?x+width/2-12-lineWidth/2:x;
    const lineY=y+(index-(lines.length-1)/2)*lineHeight;
    if(style.outlineWidthPx>0)drawCenteredTextWithLetterSpacing(ctx,line,lineX,lineY,style.letterSpacingPx,'stroke');
    drawCenteredTextWithLetterSpacing(ctx,line,lineX,lineY,style.letterSpacingPx,'fill');
    const suffixLength=highlightedLines.get(index)??0;
    if(style.highlightColor&&suffixLength){
      const suffix=line.slice(-suffixLength);
      const highlightWidth=measureSubtitleTextWidthPx(suffix,font,style);
      ctx.save();
      ctx.beginPath();
      ctx.rect(lineX+lineWidth/2-highlightWidth-1,lineY-lineHeight*.5,highlightWidth+4,lineHeight);
      ctx.clip();
      ctx.shadowColor='transparent';
      ctx.fillStyle=style.highlightColor;
      drawCenteredTextWithLetterSpacing(ctx,line,lineX,lineY,style.letterSpacingPx,'fill');
      ctx.restore();
    }
  });
  ctx.restore();

  return { displayText: subText, chunkIndex: resolved.chunkIndex };
}

export function drawStoryTitleOverlay2D(
  ctx: CanvasRenderingContext2D,
  cover: CoverDraftState,
  timeSec: number,
  totalDurationSec: number
): void {
  const titleText = stripLegacy2dReferences((cover.title || '').trim());
  const subText = stripLegacy2dReferences((cover.goldSubtitle || '').trim());
  if (!titleText && !subText) return;

  // Render clean opening title card overlay in the opening window (0..min(2.6s, duration))
  const windowEnd = Math.min(2.6, Math.max(0.6, totalDurationSec * 0.45));
  if (timeSec < 0 || timeSec > windowEnd) return;

  const titleFontFamily =
    cover.titleFont === 'Plus Jakarta Sans'
      ? '"Plus Jakarta Sans", sans-serif'
      : '"Fraunces", serif';
  const titleFontPx = Math.round(
    (64 * Math.max(50, Math.min(180, cover.titleSizePercent || 100))) / 100
  );
  const subtitleFontPx = Math.round(
    (34 * Math.max(50, Math.min(180, cover.subtitleSizePercent || 100))) / 100
  );
  const x = Math.round((SUBTITLE_CANVAS_WIDTH * Math.max(15, Math.min(85, cover.textPosXPercent || 50))) / 100);
  const y = Math.round((SUBTITLE_CANVAS_HEIGHT * Math.max(14, Math.min(34, cover.textPosYPercent * 0.45 || 20))) / 100);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (titleText) {
    ctx.font = `700 ${titleFontPx}px ${titleFontFamily}`;
    ctx.strokeStyle = '#0B0B0D';
    ctx.lineWidth = 10;
    ctx.strokeText(titleText, x, y, 940);
    ctx.fillStyle = cover.titleColor || '#F8F7F4';
    ctx.fillText(titleText, x, y, 940);
  }
  if (subText) {
    const sy = y + subtitleFontPx + 24;
    ctx.font = `700 ${subtitleFontPx}px "Plus Jakarta Sans", sans-serif`;
    ctx.strokeStyle = '#0B0B0D';
    ctx.lineWidth = 7;
    ctx.strokeText(subText, x, sy, 920);
    ctx.fillStyle = cover.subtitleColor || '#F6C453';
    ctx.fillText(subText, x, sy, 920);
  }
  ctx.restore();
}

export function drawWatermarkOverlay2D(
  ctx: CanvasRenderingContext2D,
  enabled: boolean
): void {
  if (!enabled) return;
  ctx.save();
  ctx.font = '600 32px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(11, 11, 13, 0.85)';
  ctx.lineWidth = 5;
  ctx.strokeText('@kiboverse', 1016, 96);
  ctx.fillStyle = '#F8F7F4';
  ctx.fillText('@kiboverse', 1016, 96);
  ctx.restore();
}

/**
 * Composites one exact post-ACES 1080 × 1920 master frame:
 * 1. Raw WebGL stage canvas (no UI/playhead/camera HUD)
 * 2. Optional Story Title Overlay (only when user enables it)
 * 3. Permanent Kiboverse Subtitle (Poppins 800 UPPERCASE #FFFFFF, 4px outer stroke first)
 * 4. Optional @kiboverse Watermark (active when episode.coverConfig.showWatermark && toggle)
 */
export function compositeExportFrame2D(
  ctx: CanvasRenderingContext2D,
  webglCanvas: CanvasImageSource,
  episode: KiboverseEpisodeRecord,
  timeSec: number,
  options: Mp4FrameOverlayOptions
): { subtitleText: string; chunkIndex: number } {
  ctx.save();
  ctx.setTransform(ctx.canvas.width/SUBTITLE_CANVAS_WIDTH,0,0,ctx.canvas.height/SUBTITLE_CANVAS_HEIGHT,0,0);
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#0B0B0D';
  ctx.fillRect(0, 0, SUBTITLE_CANVAS_WIDTH, SUBTITLE_CANVAS_HEIGHT);
  ctx.drawImage(webglCanvas, 0, 0, SUBTITLE_CANVAS_WIDTH, SUBTITLE_CANVAS_HEIGHT);
  ctx.restore();

  if (options.includeStoryTitleOverlay) {
    drawStoryTitleOverlay2D(ctx, episode.coverConfig, timeSec, episode.durationSec);
  }

  const subRes = drawSubtitleOverlay2D(ctx, episode, timeSec);
  drawWatermarkOverlay2D(
    ctx,
    Boolean(episode.coverConfig?.showWatermark && options.includeWatermark)
  );

  ctx.restore();
  return {
    subtitleText: subRes.displayText,
    chunkIndex: subRes.chunkIndex,
  };
}

/**
 * Fast 16×16 deterministic pixel sample on the 1080×1920 composite frame to guard against
 * black-frame / lost-WebGL-context captures before sending bytes to encoder.
 */
export function sampleCompositeFrameLuma(
  ctx: CanvasRenderingContext2D
): CanvasLumaSampleResult {
  const {width,height}=ctx.canvas;
  const stepX=width/16,stepY=height/16;
  let sumLuma = 0;
  let maxLuma = 0;
  let nonBlackCount = 0;
  let total = 0;

  for (let gy = 0; gy < 16; gy += 1) {
    const py = Math.min(height-1,Math.floor((gy+.5)*stepY));
    const row = ctx.getImageData(0,py,width,1).data;
    for (let gx = 0; gx < 16; gx += 1) {
      const px = Math.min(width-1,Math.floor((gx+.5)*stepX));
      const idx = px * 4;
      const luma = 0.2126 * row[idx] + 0.7152 * row[idx + 1] + 0.0722 * row[idx + 2];
      sumLuma += luma;
      if (luma > maxLuma) maxLuma = luma;
      if (luma > 3.5) nonBlackCount += 1;
      total += 1;
    }
  }

  const meanLuma = total > 0 ? Number((sumLuma / total).toFixed(2)) : 0;
  const nonBlackRatio = total > 0 ? Number((nonBlackCount / total).toFixed(3)) : 0;
  return {
    meanLuma,
    maxLuma: Number(maxLuma.toFixed(2)),
    nonBlackRatio,
    isLikelyBlack: maxLuma < 4 && meanLuma < 2,
  };
}
