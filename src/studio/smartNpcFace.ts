import type { FaceAnimState } from './faceEngine';
import type { Face } from '../../prototypes/p2.3a/presets';

type Point = [number, number];

export function paintFace(g: CanvasRenderingContext2D, id: Face['id'], a: FaceAnimState, skin?: string) {
  g.clearRect(0,0,1024,1024);
  if(skin){g.fillStyle=skin;g.fillRect(0,0,1024,1024);}
  const young=id==='boy'||id==='girl';
  const feminine=id==='adult-female'||id==='girl';
  const eyeX=young?163:169, eyeY=young?510:492;
  const width=young?86:98, height=young?74:feminine?61:49;
  const line=feminine?'#281c21':'#2c211e';
  const ellipse=([x,y]:Point,rx:number,ry:number,color:string|CanvasGradient)=>{
    g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fillStyle=color;g.fill();
  };
  const shadow=(x:number,y:number,r:number,alpha:number)=>{
    const blush=g.createRadialGradient(x,y,0,x,y,r);
    blush.addColorStop(0,`rgba(189,72,59,${alpha})`);blush.addColorStop(1,'rgba(189,72,59,0)');
    ellipse([x,y],r,r*.66,blush);
  };
  for(const side of [-1,1]){
    shadow(512+side*207,607,79,(young||feminine?.19:.085)+a.blushLines*.18);
    g.save();
    g.translate(512+side*eyeX,eyeY);
    g.scale(side,1);
    const open=Math.max(0,a.lidOpen*(side===-1?1-a.winkAmount:1));
    g.rotate(-a.upperDroop*.24);
    const up=height*Math.max(.07,open);
    const down=up*(young?.79:.70);
    const eyePath=()=>{
      g.beginPath();g.moveTo(-width,8);
      g.bezierCurveTo(-width*.53,-up*1.28,width*.55,-up*1.16,width,-10);
      g.bezierCurveTo(width*.61,down*1.37,-width*.52,down*1.13,-width,8);
      g.closePath();
    };
    if(open>.12){
      g.save();
      eyePath();g.clip();
      const white=g.createLinearGradient(0,-up,0,down);
      white.addColorStop(0,'#bbb0ac');white.addColorStop(.56,'#fff7ec');white.addColorStop(1,'#fffdfa');
      g.fillStyle=white;g.fillRect(-120,-130,240,260);
      const cx=-13+side*a.gazeX*27, cy=5+a.gazeY*20;
      const iris=(young?57:51)*a.irisScale;
      const gradient=g.createLinearGradient(0,cy-iris,0,cy+iris);
      gradient.addColorStop(0,'#16141a');gradient.addColorStop(.52,feminine?'#644a40':'#464047');
      gradient.addColorStop(1,feminine?'#9e7566':'#817880');
      ellipse([cx,cy],iris,iris*1.05,'#241e22');
      ellipse([cx,cy],iris-4,iris*1.05-4,gradient);
      ellipse([cx,cy-9],iris*.49*a.pupilScale,iris*.57*a.pupilScale,'#1b161a');
      ellipse([cx+side*-21,cy-22],11,11,'#fff9ed');
      ellipse([cx+side*23,cy+22],5,5,'#d9c5bc');
      g.restore();
      eyePath();g.strokeStyle='#5e3f38';g.lineWidth=4;g.stroke();
    }
    g.beginPath();g.moveTo(-width,8);
    g.bezierCurveTo(-width*.53,-up*1.28-30*a.closedCurve,width*.55,-up*1.16-31*a.closedCurve,width+(feminine?13:0),-10);
    g.strokeStyle=line;g.lineWidth=feminine?14:12;g.lineCap='round';g.stroke();
    if(feminine){
      for(let i=0;i<2;i++){
        g.beginPath();g.moveTo(width-8-i*17,-16-i*3);
        g.quadraticCurveTo(width+9-i*12,-19,width+24-i*17,-38-i*8);
        g.lineWidth=i?5:7;g.stroke();
      }
    }
    g.restore();

    g.save();
    g.translate(512+side*eyeX,eyeY-(young?103:116)-25*a.browHeight+side*a.browAsym*13);
    g.scale(side,1);g.rotate(-a.browTilt*.24);
    const thick=young?16:feminine?14:27;
    g.beginPath();g.moveTo(-width*.90,8);
    g.bezierCurveTo(-width*.59,-thick,width*.55,-thick*1.43,width*.96,9);
    g.bezierCurveTo(width*.40,-thick*.42,-width*.52,thick*.23,-width*.90,8+thick*.57);
    g.fillStyle=line;g.fill();g.restore();
  }

  const smile=a.mouthSmile-.36;
  const y=young?692:682;
  const half=(young?59:75)*(1-a.mouthO*.49);
  const center=y+32*smile;
  const gap=Math.max(a.mouthO*.65,a.mouthOpen);
  const tint=feminine?'#793a3b':'#54302c';
  if(gap>.05){
    const h=gap*(young?89:100);
    g.beginPath();g.moveTo(512-half,y);
    g.quadraticCurveTo(512,center-12*a.mouthO,512+half,y);
    g.quadraticCurveTo(512+half*.67,y+h,512,y+h);
    g.quadraticCurveTo(512-half*.70,y+h,512-half,y);
    g.closePath();
    const inside=g.createLinearGradient(0,y,0,y+h);
    inside.addColorStop(0,'#3e2029');inside.addColorStop(.65,'#7e3c41');inside.addColorStop(1,'#c37870');
    g.lineWidth=5;g.strokeStyle=tint;g.fillStyle=inside;g.fill();g.stroke();
    if(smile>.2&&gap>.32){
      g.save();g.clip();
      g.fillStyle='#fff0e3';g.fillRect(512-half*.97,y,half*1.94,13);g.restore();
    }
  } else {
    g.beginPath();g.moveTo(512-half,y);
    g.quadraticCurveTo(512,center,512+half,y);
    g.lineCap='round';g.lineWidth=feminine?6:7;g.strokeStyle=tint;g.stroke();
  }
}
