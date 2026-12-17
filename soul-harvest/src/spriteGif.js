// Dependency-free GIF89a encoder. Fixed 9-bit LZW codes with frequent clear codes
// keep the dictionary below 512 entries. Index zero is reserved for transparency.
export function encodeSpriteGif(frames, width, height, delayCs) {
  if (!frames.length || width < 1 || height < 1 || width > 65535 || height > 65535) throw Error('Invalid GIF dimensions');
  const bytes = [], put = (...v) => { for (const n of v) bytes.push(n & 255); };
  const word = n => put(n, n >> 8);
  const ascii = s => { for (const c of s) put(c.charCodeAt(0)); };
  ascii('GIF89a'); word(width); word(height); put(0xf7,0,0);
  for (let i=0;i<256;i++) put(Math.round((i>>5)*255/7),Math.round(((i>>2)&7)*255/7),Math.round((i&3)*255/3));
  put(0x21,0xff,11); ascii('NETSCAPE2.0'); put(3,1,0,0,0);
  for (const rgba of frames) {
    if(rgba.length!==width*height*4) throw Error('Invalid GIF frame');
    put(0x21,0xf9,4,9); word(Math.max(2,Math.round(delayCs))); put(0,0);
    put(0x2c); word(0); word(0); word(width); word(height); put(0,8);
    let block=[], bits=0, value=0;
    const flush=()=>{if(block.length){put(block.length);for(const b of block)put(b);block=[];}};
    const byte=b=>{block.push(b&255);if(block.length===255)flush();};
    const code=n=>{value|=n<<bits;bits+=9;while(bits>=8){byte(value);value>>>=8;bits-=8;}};
    code(256);
    for(let i=0;i<rgba.length;i+=4){
      if(i && (i/4)%200===0)code(256);
      const idx=rgba[i+3]<128?0:Math.max(1,((rgba[i]>>5)<<5)|((rgba[i+1]>>5)<<2)|(rgba[i+2]>>6));
      code(idx);
    }
    code(257);if(bits)byte(value);flush();put(0);
  }
  put(0x3b);return Uint8Array.from(bytes);
}
