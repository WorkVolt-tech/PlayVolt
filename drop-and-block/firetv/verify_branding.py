"""Fail the release if the built APK doesn't contain the official artwork."""
from pathlib import Path
import io
import re
import subprocess
import sys
import zipfile
from PIL import Image, ImageChops

apk, generated, aapt = sys.argv[1:]
generated = Path(generated)
badging = subprocess.check_output([aapt, "dump", "badging", apk], text=True)
assert "versionCode='3'" in badging, "Unexpected APK version"
assert "Drop & Block TV" in badging, "Incorrect app label"
assert "leanback-launchable-activity:" in badging, "TV launcher missing"
icons = re.findall(r"^application-icon-\d+:'([^']+)'", badging, re.M)
assert icons and all("official_launcher.png" in path for path in icons), icons
with zipfile.ZipFile(apk) as archive:
    paths = archive.namelist()
    assert not any(path.endswith("/ic_launcher.xml") for path in paths), "Legacy icon packaged"
    for expected in generated.rglob("*.png"):
        folder = expected.parent.name
        # aapt may add a version qualifier (e.g. mipmap-mdpi-v4).
        matches = [p for p in paths if p.startswith("res/" + folder + "/")
                   or p.startswith("res/" + folder + "-v")]
        matches = [p for p in matches if p.endswith("/" + expected.name)]
        assert len(matches) == 1, (expected, matches)
        with Image.open(expected) as original, Image.open(io.BytesIO(archive.read(matches[0]))) as actual:
            assert original.size == actual.size, matches[0]
            assert ImageChops.difference(original.convert("RGB"), actual.convert("RGB")).getbbox() is None, matches[0]
        print("Verified packaged artwork:", matches[0])
    assert all(path in paths for path in icons), "Launcher references missing icon"
print("Verified Drop & Block TV 1.2: official artwork, launcher entry, no placeholder")
