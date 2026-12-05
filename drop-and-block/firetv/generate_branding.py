"""Generate Android TV resources from the official Drop & Block website artwork."""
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
    # Use the complete official artwork for the square Android launcher icon.
    ImageOps.contain(artwork, (512, 512), Image.Resampling.LANCZOS).save(
        drawable / "official_launcher.png", optimize=True
    )
    # Use the central wordmark for a full-width 16:9 TV tile. Keep the
    # original proportions and both words visible; extend the dark edges.
    w, h = artwork.size
    crop = artwork.crop((0, round(h * 0.23), w, round(h * 0.80)))
    banner = ImageOps.fit(artwork, (640, 360), Image.Resampling.LANCZOS).filter(ImageFilter.GaussianBlur(32))
    banner = Image.blend(banner, Image.new("RGB", banner.size, "#080b25"), 0.80)
    wordmark = ImageOps.contain(crop, (608, 340), Image.Resampling.LANCZOS)
    # The logo artwork has a navy background; gently blend only the outer edges.
    mask = Image.new("L", wordmark.size, 255)
    from PIL import ImageDraw
    draw = ImageDraw.Draw(mask)
    edge = 9
    for i in range(edge):
        draw.rectangle((i, i, wordmark.width - 1 - i, wordmark.height - 1 - i),
                       outline=round(255 * i / edge))
    banner.paste(wordmark, ((640-wordmark.width)//2, (360-wordmark.height)//2), mask)
    banner.resize((320, 180), Image.Resampling.LANCZOS).save(
        drawable / "tv_banner.png", optimize=True
    )
