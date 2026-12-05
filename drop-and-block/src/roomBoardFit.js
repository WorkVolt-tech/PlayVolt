export function boardWidthForViewport({availableHeight,availableWidth,columns,rows,chrome=38}){
 const fit=Math.floor(Math.max(0,availableHeight-chrome)*columns/Math.max(1,rows));
 return Math.min(availableWidth,Math.max(0,fit),720);
}
