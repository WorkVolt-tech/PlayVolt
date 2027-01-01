import base64,json,io
from PIL import Image
S='/tmp/claude-0/s/452515448397/scratchpad/toon/'; b=lambda d,m:'data:image/'+m+';base64,'+base64.b64encode(d).decode()
i=Image.open(S+'bg1.png').convert('RGB').crop((0,200,1240,1060)); f=io.BytesIO(); i.save(f,'JPEG',quality=88)
h=open('/home/user/playvolt/echoes-of-gaia/prototypes/cartoon/page.html').read()
h=h.replace('/*MAPS*/0','['+','.join(open(S+f'raw/{t}.map.json').read() for t in range(3))+']').replace('/*SRC*/0',json.dumps([b(open(S+f'raw/{t}.webp','rb').read(),'webp') for t in range(3)])).replace('/*BG*/0',json.dumps(b(f.getvalue(),'jpeg')))
h=h.replace('620-sw/2,800-sh*.86','620-sw/2,620-sh*.86')
open(S+'index.html','w').write(h); print(len(h))
