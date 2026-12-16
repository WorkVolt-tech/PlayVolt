// Cloudflare hibernating WebSockets, with bounded, single-use admission tickets.
// Events carry no match data: clients re-read the authorized HTTP projection.
export type Ticket={digest:string;principal:string;watch:boolean;expires:number};
export type Socket=WebSocket&{serializeAttachment(value:unknown):void;deserializeAttachment():unknown};
export interface SocketContext{acceptWebSocket?(socket:Socket):void;getWebSockets?():Socket[]}
declare const WebSocketPair:{new():{0:Socket;1:Socket}};
export function socketUpgrade(ctx:SocketContext,principal:string,watch:boolean){
 if(!ctx.acceptWebSocket||!ctx.getWebSockets)return new Response(null,{status:503});
 const sockets=ctx.getWebSockets();
 for(const ws of sockets){const a=ws.deserializeAttachment() as {principal?:string;watch?:boolean}|null;if(a?.principal===principal&&a.watch===watch){try{ws.close(1000,'Replaced');}catch{}}}
 if(ctx.getWebSockets().filter(ws=>ws.readyState===1).length>=12)return new Response(null,{status:429});
 const pair=new WebSocketPair();ctx.acceptWebSocket(pair[1]);pair[1].serializeAttachment({principal,watch});
 return new Response(null,{status:101,webSocket:pair[0],headers:{'Sec-WebSocket-Protocol':'endzone.v1'}} as ResponseInit&{webSocket:Socket});
}
export function notifySockets(ctx:SocketContext,valid:(principal:string,watch:boolean)=>boolean){
 for(const ws of ctx.getWebSockets?.()??[]){
  try{const a=ws.deserializeAttachment() as {principal?:string;watch?:boolean}|null;
   if(!a?.principal||!valid(a.principal,a.watch===true))ws.close(1000,'Room ended');
   else ws.send('changed');
  }catch{try{ws.close(1011,'Reconnect');}catch{}}
 }
}
export function ticketProtocol(req:Request){
 if(req.method!=='GET'||req.headers.get('Upgrade')?.toLowerCase()!=='websocket')return null;
 const parts=(req.headers.get('Sec-WebSocket-Protocol')??'').split(',').map(p=>p.trim());
 if(parts.length!==2||parts[0]!=='endzone.v1'||!/^ticket\.[a-f0-9]{64}$/.test(parts[1]))return null;
 return parts[1].slice(7);
}
