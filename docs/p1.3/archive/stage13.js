import {createMp4ExportStageSession} from './src/studio/productionStageEngine'
import episode from './public/assets/episodes/ep_mxsqjqeh_4gwfa/episode.json'
window.testStage=async()=>{
 const s=createMp4ExportStageSession(episode,{}, {allowSoftwareFallback:true})
 try{
 await s.preloadAllAssets()
 await s.renderFrameAtTimecode(0,60000)
 return [s.canvas.width,s.canvas.height,s.isContextLost(),s.gpuInfo.contextAntialias,s.canvas.toDataURL().length]
 }finally{s.dispose()}
}
