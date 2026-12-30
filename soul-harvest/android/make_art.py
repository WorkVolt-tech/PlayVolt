from pathlib import Path
from PIL import Image, ImageOps
root = Path(__file__).resolve().parent
public = root.parent / 'public'
res = root / 'app/src/main/res'
icon = Image.open(public / 'soul-harvest-icon.png').convert('RGBA')
for density, size in [('mdpi',48),('hdpi',72),('xhdpi',96),('xxhdpi',144),('xxxhdpi',192)]:
    folder = res / ('mipmap-'+density)
    folder.mkdir(parents=True,exist_ok=True)
    ImageOps.contain(icon,(size,size),Image.Resampling.LANCZOS).resize((size,size)).save(folder/'ic_launcher.png')
banner = Image.new('RGB',(320,180),'#110b1c')
logo = ImageOps.contain(Image.open(public/'soul-harvest-logo.webp').convert('RGBA'),(300,158),Image.Resampling.LANCZOS)
banner.paste(logo,((320-logo.width)//2,(180-logo.height)//2),logo)
folder = res/'drawable-xhdpi'
folder.mkdir(parents=True,exist_ok=True)
banner.save(folder/'banner.png')
