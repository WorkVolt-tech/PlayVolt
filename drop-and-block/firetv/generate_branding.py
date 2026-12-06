"""Generate all Android launcher and TV banner resources from the official logo."""
from pathlib import Path
import sys
from PIL import Image, ImageOps, ImageFilter

root = Path(__file__).resolve().parents[1]
source = root / "public" / "drop-block-logo.webp"
out = Path(sys.argv[1])
drawable = out / "drawable-nodpi"
drawable.mkdir(parents=True, exist_ok=True)
with Image.open(source) as image:
    artwork = image.convert("RGB")
    # Android and Fire OS use different launcher densities; all point to
    # the same artwork, never a placeholder vector or a cropped chip icon.
    for density, size in (("mdpi", 48), ("hdpi", 72), ("xhdpi", 96),
                          ("xxhdpi", 144), ("xxxhdpi", 192), ("nodpi", 512)):
        folder = out / ("mipmap-" + density)
        folder.mkdir(parents=True, exist_ok=True)
        icon = ImageOps.pad(artwork, (size, size), Image.Resampling.LANCZOS,
                            color="#080b25")
        icon.save(folder / "official_launcher.png", optimize=True)
    # TV's 16:9 banner: keep the whole official wordmark readable, with
    # a dark extension at the sides rather than stretching the artwork.
    w, h = artwork.size
    crop = artwork.crop((0, round(h * .24), w, round(h * .81)))
    banner = ImageOps.fit(artwork, (640, 360), Image.Resampling.LANCZOS).filter(ImageFilter.GaussianBlur(32))
    banner = Image.blend(banner, Image.new("RGB", banner.size, "#080b25"), .82)
    wordmark = ImageOps.contain(crop, (608, 340), Image.Resampling.LANCZOS)
    banner.paste(wordmark, ((640-wordmark.width)//2, (360-wordmark.height)//2))
    banner.resize((320, 180), Image.Resampling.LANCZOS).save(
        drawable / "tv_banner.png", optimize=True)
