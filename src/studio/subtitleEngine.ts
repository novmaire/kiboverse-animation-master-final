import {
  PERMANENT_SUBTITLE_STANDARD,
  type EpisodeCueItem,
  type SubtitleStyleConfig,
} from '../types/productionLayout';

export const SUBTITLE_CANVAS_WIDTH = 1080;
export const SUBTITLE_CANVAS_HEIGHT = 1920;
export const SUBTITLE_BASE_FONT_PX = 84;
export const SUBTITLE_SAFE_MAX_LINE_WIDTH_PX = 920;
export const SUBTITLE_SHORT_PAIR_MAX_WIDTH_RATIO = 0.58;

let measureCanvasCtx: CanvasRenderingContext2D | null = null;

function getMeasureContext(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (!measureCanvasCtx) {
    const canvas = document.createElement('canvas');
    measureCanvasCtx = canvas.getContext('2d');
  }
  return measureCanvasCtx;
}

function estimateFallbackTextWidthPx(
  text: string,
  fontSizePx: number,
  letterSpacingPx: number
): number {
  let widthUnits = 0;
  for (const ch of text) {
    if (ch === ' ') {
      widthUnits += 0.34;
    } else if ('IL1!|.,:;'.includes(ch)) {
      widthUnits += 0.36;
    } else if ('MW@#%&'.includes(ch)) {
      widthUnits += 0.94;
    } else if (ch >= 'A' && ch <= 'Z') {
      widthUnits += 0.69;
    } else {
      widthUnits += 0.58;
    }
  }
  const spacing = Math.max(0, text.length - 1) * letterSpacingPx;
  return widthUnits * fontSizePx + spacing;
}

export function measureSubtitleTextWidthPx(
  text: string,
  fontSizePx: number,
  style: SubtitleStyleConfig
): number {
  const ctx = getMeasureContext();
  if (ctx) {
    const fontStyle = style.fontStyle === 'italic' ? 'italic' : 'normal';
    const fontWeight = style.fontWeight || 800;
    const fontFamily = style.fontFamily || 'Poppins';
    ctx.font = `${fontStyle} ${fontWeight} ${fontSizePx}px "${fontFamily}", sans-serif`;
    const metrics = ctx.measureText(text);
    const spacing=Math.max(0,splitSubtitleGraphemes(text).length-1)*(style.letterSpacingPx||0);
    return metrics.width + spacing;
  }
  return estimateFallbackTextWidthPx(text, fontSizePx, style.letterSpacingPx || 0);
}

export function computeBaseSubtitleFontPx(style: SubtitleStyleConfig): number {
  const pct = Number.isFinite(style.sizePercent) ? style.sizePercent : 70;
  return Math.max(22, Number(((SUBTITLE_BASE_FONT_PX * pct) / 100).toFixed(2)));
}

export function computeFittedSingleLineFontPx(
  displayText: string,
  style: SubtitleStyleConfig
): number {
  const basePx = computeBaseSubtitleFontPx(style);
  if (!displayText) return basePx;
  const measured = measureSubtitleTextWidthPx(displayText, basePx, style);
  if (measured <= SUBTITLE_SAFE_MAX_LINE_WIDTH_PX || measured <= 0) {
    return basePx;
  }
  // Controlled proportional shrink for exceptionally long words; never wrap or truncate
  const ratio = SUBTITLE_SAFE_MAX_LINE_WIDTH_PX / measured;
  return Math.max(24, Number((basePx * ratio).toFixed(2)));
}

function normalizeDisplayWord(rawWord: string, uppercase: boolean): string {
  // Trim leading/trailing comma or sentence-ending period for cleaner word-by-word cards,
  // while keeping ? and ! for expressive pacing; source script/VO text is never mutated.
  const cleaned = rawWord.replace(/^[,\s]+|[,\s.]+$/g, '');
  const token = cleaned || rawWord.trim();
  return uppercase ? token.toUpperCase() : token;
}

const SHORT_LEAD_WORDS = new Set([
  'DI',
  'KE',
  'SI',
  'OH',
  'EH',
  'YA',
  'NO',
  'IN',
  'ON',
  'AT',
  'TO',
  'OF',
  'BY',
  'A',
]);

/**
 * Deterministically partitions a cue text into 1-line subtitle chunks matching Kiboverse FINAL rules:
 * - Default mode ('word-by-word'): 1 word, or at most 2 short words when both fit cleanly on 1 line
 *   (e.g. "DI DUNIA" -> "INI" -> "ADA" -> "ATURAN" -> "ANEH").
 * - Never wraps to 2 lines in default mode; never drops or truncates words.
 */
export function buildWordByWordSubtitleChunks(
  rawText: string,
  style: SubtitleStyleConfig = PERMANENT_SUBTITLE_STANDARD
): string[] {
  const trimmed = rawText.replace(/\s+/g, ' ').trim();
  if (!trimmed) return [];

  if (style.mode === 'line-by-line') {
    const words = trimmed
      .split(' ')
      .map((w) => w.trim())
      .filter(Boolean);
    const lines: string[] = [];
    let current = '';
    for (const w of words) {
      const cand = current ? `${current} ${w}` : w;
      const dispCand = style.uppercase ? cand.toUpperCase() : cand;
      const basePx = computeBaseSubtitleFontPx(style);
      if (!current || measureSubtitleTextWidthPx(dispCand, basePx, style) <= SUBTITLE_SAFE_MAX_LINE_WIDTH_PX) {
        current = cand;
      } else {
        lines.push(style.uppercase ? current.toUpperCase() : current);
        current = w;
      }
    }
    if (current) {
      lines.push(style.uppercase ? current.toUpperCase() : current);
    }
    return lines;
  }

  const rawWords = trimmed
    .split(' ')
    .map((w) => normalizeDisplayWord(w, style.uppercase))
    .filter(Boolean);

  if (rawWords.length === 0) return [];

  const maxWords = Math.max(1, Math.min(2, style.maxShortWordsPerChunk || 2));
  const basePx = computeBaseSubtitleFontPx(style);
  const maxPairWidthPx = SUBTITLE_SAFE_MAX_LINE_WIDTH_PX * SUBTITLE_SHORT_PAIR_MAX_WIDTH_RATIO;

  const chunks: string[] = [];
  let i = 0;
  while (i < rawWords.length) {
    const first = rawWords[i];
    const next = i + 1 < rawWords.length ? rawWords[i + 1] : null;
    const upperFirst = first.toUpperCase();

    const firstIsVeryShortLead =
      first.length <= 2 || SHORT_LEAD_WORDS.has(upperFirst);

    if (maxWords >= 2 && next && firstIsVeryShortLead && next.length <= 8) {
      const combined = `${first} ${next}`;
      const width = measureSubtitleTextWidthPx(combined, basePx, style);
      if (width <= maxPairWidthPx) {
        chunks.push(combined);
        i += 2;
        continue;
      }
    }

    chunks.push(first);
    i += 1;
  }

  return chunks;
}

const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter(undefined,{granularity:'grapheme'}):null;
export function splitSubtitleGraphemes(text:string):string[] {
  return segmenter?Array.from(segmenter.segment(text),item=>item.segment):text?[text]:[];
}

export function groupSubtitleCharacters(text:string):string[] {
  if(!segmenter)return text?[text]:[];
  const groups:string[]=[];
  let pending='', visible=0;
  for(const char of splitSubtitleGraphemes(text)){
    const showsInk=!/^[\s\p{Default_Ignorable_Code_Point}]+$/u.test(char);
    if(showsInk&&visible===2){groups.push(pending);pending='';visible=0;}
    pending+=char;
    if(showsInk)visible++;
  }
  if(visible===2||!groups.length)groups.push(pending);
  else groups[groups.length-1]+=pending;
  return groups.filter(Boolean);
}

type Reveal = {text:string;startSec:number;page:number};
const revealCache=new WeakMap<EpisodeCueItem,WeakMap<SubtitleStyleConfig,Reveal[]>>();
function buildReveal(cue:EpisodeCueItem,style:SubtitleStyleConfig):Reveal[] {
  const cached=revealCache.get(cue)?.get(style);
  if(cached)return cached;
  const text=cue.subtitleText??cue.text;
  const groups=groupSubtitleCharacters(text);
  const graphemes=splitSubtitleGraphemes(text);
  const sourceOffsets=new Map<number,number>();
  if(text===cue.text&&cue.graphemeTimestamps?.length){
    let head=0;
    for(const [index,char] of graphemes.entries()){sourceOffsets.set(index,head);head+=char.length;}
  }
  const graphemeTimes=new Map((cue.graphemeTimestamps??[]).map(item=>[sourceOffsets.get(item.index),item.startSec]));
  const wordOffsets:Array<{from:number;length:number;startSec:number;endSec:number}>=[];
  let search=0;
  for(const stamp of text===cue.text?cue.wordTimestamps??[]:[]){
    const word=stamp.word.trim();
    const from=word?cue.text.toLocaleLowerCase().indexOf(word.toLocaleLowerCase(),search):-1;
    if(from<0||stamp.endSec<=stamp.startSec)continue;
    search=from+word.length;
    wordOffsets.push({...stamp,from,length:word.length});
  }
  let offset=0,page=0,line='',lines=1,previous=cue.startSec;
  const base=computeBaseSubtitleFontPx(style), width=SUBTITLE_CANVAS_WIDTH*(style.maxWidthPercent??84)/100;
  const fallbackSpan=Math.max(.001,cue.endSec-cue.startSec);
  const speed=style.revealSpeed??1;
  const reveals=groups.map((text,index)=>{
    const first=offset+(text.match(/^\s*/u)?.[0].length??0);
    const stamp=wordOffsets.find(w=>first>=w.from&&first<w.from+w.length);
    const charTime=graphemeTimes.get(first);
    const elapsed=charTime!==undefined?charTime-cue.startSec:stamp?stamp.startSec-cue.startSec+(stamp.endSec-stamp.startSec)*(first-stamp.from)/stamp.length:
      fallbackSpan*index/Math.max(1,groups.length);
    const startSec=Math.min(cue.endSec-.001,Math.max(previous,cue.startSec+elapsed/speed));
    previous=startSec;
    offset+=text.length;
    const candidate=line+text;
    if(line&&measureSubtitleTextWidthPx(candidate.trim(),base,style)>width){
      lines++;
      if(lines>Math.max(1,style.maxLines)){page++;lines=1;line=text;}
      else line=text;
    }else line=candidate;
    return {text,startSec,page};
  });
  const byStyle=revealCache.get(cue)??new WeakMap();
  byStyle.set(style,reveals);revealCache.set(cue,byStyle);
  return reveals;
}

export function wrapSubtitleText(text:string,fontPx:number,style:SubtitleStyleConfig,maxWidth:number):string[]{
  const lines:string[]=[];
  for(const paragraph of text.split(/\r?\n/u)){
    let line='';
    for(const token of paragraph.match(/\s+|\S+/gu)??[]){
      if(line.trim()&&token.trim()&&measureSubtitleTextWidthPx(line+token,fontPx,style)>maxWidth){
        lines.push(line.trim());line='';
      }
      line+=token;
    }
    lines.push(line.trim());
  }
  return lines;
}

export interface ActiveSubtitleResolution {
  cue: EpisodeCueItem | null;
  displayText: string;
  highlightText?: string;
  chunkIndex: number;
  totalChunks: number;
  fittedFontPx: number;
  timingPrecision: 'character_timestamp' | 'word_timestamp' | 'estimated_local' | 'planned';
}

const captionCache=new WeakMap<EpisodeCueItem,EpisodeCueItem[]>();
export function getSubtitleSegments(cue:EpisodeCueItem):EpisodeCueItem[]{
  if(!cue.subtitleSegments?.length)return [cue];
  const cached=captionCache.get(cue);if(cached)return cached;
  const segments=cue.subtitleSegments.map(segment=>({...cue,id:segment.id,subtitleText:segment.text,
    startSec:segment.startSec,endSec:segment.endSec,subtitleSegments:undefined,wordTimestamps:undefined,
    graphemeTimestamps:undefined,timingSource:'estimated_local' as const})).sort((a,b)=>a.startSec-b.startSec);
  captionCache.set(cue,segments);
  return segments;
}

export function resolveActiveSubtitleCueAndChunk(
  cues: EpisodeCueItem[],
  playheadSec: number,
  style: SubtitleStyleConfig
): ActiveSubtitleResolution {
  const adjustedTime = playheadSec - (Number.isFinite(style.timingOffsetSec) ? style.timingOffsetSec : 0);

  const visibleCues = cues.flatMap(getSubtitleSegments).filter((cue) => {
    if (cue.kind === 'narration' && !style.showNarration) return false;
    if (cue.kind === 'dialogue' && !style.showDialogue) return false;
    return (cue.subtitleText??cue.text).trim().length > 0;
  });

  const activeCue =
    visibleCues.find(
      (cue) => adjustedTime >= cue.startSec && adjustedTime <= cue.endSec
    ) ?? null;

  if (!activeCue) {
    return {
      cue: null,
      displayText: '',
      chunkIndex: -1,
      totalChunks: 0,
      fittedFontPx: computeBaseSubtitleFontPx(style),
      timingPrecision: 'planned',
    };
  }

  if (style.mode==='character-by-character') {
    const plan=buildReveal(activeCue,style);
    let index=-1;
    for(let i=0;i<plan.length&&plan[i].startSec<=adjustedTime;i++)index=i;
    const page=plan[index]?.page;
    const rawDisplay=index<0?'':plan.slice(0,index+1).filter(item=>item.page===page).map(item=>item.text).join('');
    const highlightText=plan[index]?.text.trimEnd();
    return {cue:activeCue,displayText:style.uppercase?rawDisplay.toLocaleUpperCase():rawDisplay,
      highlightText:style.uppercase?highlightText?.toLocaleUpperCase():highlightText,chunkIndex:index,totalChunks:plan.length,
      fittedFontPx:computeBaseSubtitleFontPx(style),
      timingPrecision:activeCue.graphemeTimestamps?.length&&activeCue.subtitleText===undefined?'character_timestamp':
        activeCue.wordTimestamps?.length&&activeCue.subtitleText===undefined?'word_timestamp':
        activeCue.timingSource==='estimated_local'?'estimated_local':'planned'};
  }

  // Prefer imported per-word timestamps when available (respects pauses/silences strictly)
  const wordTs = activeCue.wordTimestamps;
  if (activeCue.subtitleText===undefined && Array.isArray(wordTs) && wordTs.length > 0 && style.mode === 'word-by-word') {
    const activeIdx = wordTs.findIndex(
      (wt) => adjustedTime >= wt.startSec && adjustedTime <= wt.endSec
    );
    if (activeIdx < 0) {
      // Silence/pause between words: hide subtitle cleanly without stretching previous word
      return {
        cue: activeCue,
        displayText: '',
        chunkIndex: -1,
        totalChunks: wordTs.length,
        fittedFontPx: computeBaseSubtitleFontPx(style),
        timingPrecision: 'word_timestamp',
      };
    }

    const rawToken = normalizeDisplayWord(wordTs[activeIdx].word, style.uppercase);
    const fittedFontPx = computeFittedSingleLineFontPx(rawToken, style);
    return {
      cue: activeCue,
      displayText: rawToken,
      chunkIndex: activeIdx,
      totalChunks: wordTs.length,
      fittedFontPx,
      timingPrecision: 'word_timestamp',
    };
  }

  const customChunks =
    activeCue.subtitleText===undefined && Array.isArray(activeCue.subtitleChunks) && activeCue.subtitleChunks.length > 0
      ? activeCue.subtitleChunks.map((c) => (style.uppercase ? c.toUpperCase() : c))
      : buildWordByWordSubtitleChunks(activeCue.subtitleText??activeCue.text, style);

  if (customChunks.length === 0) {
    return {
      cue: activeCue,
      displayText: '',
      chunkIndex: -1,
      totalChunks: 0,
      fittedFontPx: computeBaseSubtitleFontPx(style),
      timingPrecision: activeCue.timingSource === 'estimated_local' ? 'estimated_local' : 'planned',
    };
  }

  const span = Math.max(0.05, activeCue.endSec - activeCue.startSec);
  const progress = Math.max(0, Math.min(0.999999, (adjustedTime - activeCue.startSec) / span));
  const chunkIndex = Math.min(
    customChunks.length - 1,
    Math.floor(progress * customChunks.length)
  );
  const displayText = customChunks[chunkIndex] ?? '';
  const fittedFontPx = computeFittedSingleLineFontPx(displayText, style);

  return {
    cue: activeCue,
    displayText,
    chunkIndex,
    totalChunks: customChunks.length,
    fittedFontPx,
    timingPrecision: activeCue.timingSource === 'estimated_local' ? 'estimated_local' : 'planned',
  };
}

export function exportSubtitleCaptions(cues:EpisodeCueItem[],style:SubtitleStyleConfig,format:'srt'|'vtt'):string{
  const textTime=(time:number)=>{
    const ms=Math.round(Math.max(0,time)*1000);
    return [Math.floor(ms/3600000),Math.floor(ms/60000)%60,Math.floor(ms/1000)%60]
      .map(part=>String(part).padStart(2,'0')).join(':')+(format==='srt'?',':'.')+String(ms%1000).padStart(3,'0');
  };
  const text=cues.flatMap(getSubtitleSegments).filter(cue=>cue.kind==='narration'?style.showNarration:style.showDialogue)
    .filter(cue=>(cue.subtitleText??cue.text).trim()).sort((a,b)=>a.startSec-b.startSec)
    .map((cue,index)=>`${index+1}\n${textTime(cue.startSec+style.timingOffsetSec)} --> ${textTime(cue.endSec+style.timingOffsetSec)}\n${cue.subtitleText??cue.text}`)
    .join('\n\n');
  return (format==='vtt'?'WEBVTT\n\n':'')+text+'\n';
}
