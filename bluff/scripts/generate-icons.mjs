import {PNG} from 'pngjs';
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
const publicDir=fileURLToPath(new URL('../public/',import.meta.url));
export const ICONS=[['favicon-32.png',32,false],['apple-touch-icon.png',180,true],['icon-192.png',192,false],['icon-512.png',512,false],['icon-maskable-192.png',192,true],['icon-maskable-512.png',512,true]];
// Preserve original artwork. The padded square lies completely in the maskable safe circle.
export function makeIcon(source,size,padded=false){
 const target=new PNG({width:size,height:size});
 const scale=Math.min(size/source.width,size/source.height)*(padded?0.55:1);
 const w=Math.max(1,Math.floor(source.width*scale)),h=Math.max(1,Math.floor(source.height*scale)),left=Math.floor((size-w)/2),top=Math.floor((size-h)/2);
 const bg=[12,18,23];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const dest=(y*size+x)*4;target.data[dest]=bg[0];target.data[dest+1]=bg[1];target.data[dest+2]=bg[2];target.data[dest+3]=padded?255:0;
  if(x<left||x>=left+w||y<top||y>=top+h)continue;
  // Bilinear resampling with premultiplied alpha prevents dark transparent edges.
  const sx=Math.max(0,Math.min(source.width-1,((x-left+.5)*source.width/w)-.5)),sy=Math.max(0,Math.min(source.height-1,((y-top+.5)*source.height/h)-.5));
  const x0=Math.floor(sx),y0=Math.floor(sy),x1=Math.min(x0+1,source.width-1),y1=Math.min(y0+1,source.height-1),dx=sx-x0,dy=sy-y0;
  const samples=[[x0,y0,(1-dx)*(1-dy)],[x1,y0,dx*(1-dy)],[x0,y1,(1-dx)*dy],[x1,y1,dx*dy]];
  let alpha=0;const rgb=[0,0,0];for(const [xx,yy,weight] of samples){const pos=(yy*source.width+xx)*4,a=source.data[pos+3]/255*weight;alpha+=a;for(let ch=0;ch<3;ch++)rgb[ch]+=source.data[pos+ch]*a;}
  for(let ch=0;ch<3;ch++)target.data[dest+ch]=Math.round(padded?rgb[ch]+bg[ch]*(1-alpha):alpha?rgb[ch]/alpha:0);
  target.data[dest+3]=padded?255:Math.round(alpha*255);
 }
 return target;
}
export function generateIcons(){const source=PNG.sync.read(readFileSync(join(publicDir,'bluff-icon.png')));for(const [name,size,padded] of ICONS)writeFileSync(join(publicDir,name),PNG.sync.write(makeIcon(source,size,padded)));console.log('Bluff icons generated from '+source.width+'×'+source.height+' original: '+ICONS.map(([n])=>n).join(', '));}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1])generateIcons();
