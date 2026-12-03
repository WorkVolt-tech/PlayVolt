import React,{useMemo} from 'react';
import qrcode from 'qrcode-generator';
export function QrCode({url,label}){
 const code=useMemo(()=>{const qr=qrcode(0,'M');qr.addData(url);qr.make();const n=qr.getModuleCount();let d='';for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x))d+='M'+(x+4)+' '+(y+4)+'h1v1h-1z';return {n:n+8,d}},[url]);
 return <svg className="tv-qr" viewBox={'0 0 '+code.n+' '+code.n} role="img" aria-label={label} shapeRendering="crispEdges"><rect width={code.n} height={code.n} fill="white"/><path d={code.d} fill="#071014"/></svg>;
}
