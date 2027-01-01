import json,sys
from PIL import Image
t=sys.argv[1]; m=json.load(open(f'raw/{t}.json')); raw=open(f'raw/{t}.bin','rb').read(); o=0; fr=[]
for k,w in m:
    im=Image.frombytes('RGBA',(w,w),raw[o:o+w*w*4]); o+=w*w*4; b=im.getbbox(); cx,cy,p=(w/2,70*3,3) if k[0]=='h' else (w/2,44*w/56,w//56); fr.append((k,im.crop(b),round(b[0]-cx),round(b[1]-cy),p))
fr.sort(key=lambda f:-f[1].height); W=1800; x=y=h=0; out={}; pos=[]
for k,im,ox,oy,p in fr:
    if x+im.width+1>W: x=0;y+=h+1;h=0
    pos.append((im,x,y)); out[k]=[x,y,im.width,im.height,ox,oy,p]; x+=im.width+1; h=max(h,im.height)
A=Image.new('RGBA',(W,y+h))
for im,x,y in pos: A.paste(im,(x,y))
A.save(f'raw/{t}.webp',lossless=True,quality=100,method=5); json.dump(out,open(f'raw/{t}.map.json','w'),separators=(',',':')); import os; print(t,A.size,os.path.getsize(f'raw/{t}.webp'))
