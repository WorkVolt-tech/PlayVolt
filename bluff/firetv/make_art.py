# Generate launcher assets from the existing, approved Bluff logo.
from pathlib import Path
from PIL import Image
root=Path(__file__).resolve().parent
logo=Image.open(root.parent/'public/bluff-logo.webp').convert('RGBA')
res=root/'app/src/main/res'
def make(w,h,folder,name):
    bg=Image.new('RGBA',(w,h),(16,28,36,255))
    im=logo.copy()
    im.thumbnail((int(w*.92),int(h*.92)),Image.Resampling.LANCZOS)
    bg.alpha_composite(im,((w-im.width)//2,(h-im.height)//2))
    p=res/folder
    p.mkdir(parents=True,exist_ok=True)
    bg.convert('RGB').save(p/name)
for dpi,size in [('mdpi',48),('hdpi',72),('xhdpi',96),('xxhdpi',144),('xxxhdpi',192)]:
    make(size,size,'mipmap-'+dpi,'ic_launcher.png')
make(320,180,'drawable-xhdpi','banner.png')
