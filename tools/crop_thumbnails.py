"""Cut the round thumbnails (profile pictures, badges, group pictures) out of
the three sheets in img/sheets/.

Usage:
    python3 tools/crop_thumbnails.py [--force]

Existing images are kept unless --force is given.

What to cut, and from where, comes from js/thumbs.js (read through Node).
Each thumbnail is saved as a round WebP with a transparent background:
img/avatars/<id>.webp, img/badges/<id>.webp and img/groups/<id>.webp.
Needs Pillow.
"""
import json
import pathlib
import subprocess
import sys

from PIL import Image, ImageDraw, ImageFilter

ROOT = pathlib.Path(__file__).resolve().parent.parent
SHEETS = ROOT / "img" / "sheets"
SIZE = 200  # output width and height in pixels

# Circle bounds measured on each sheet: x ranges per column, y ranges per row.
ICON_X = [(73, 187), (203, 318), (333, 448), (465, 579), (599, 713), (733, 847), (865, 979), (995, 1109), (1124, 1236), (1248, 1360)]
ICON_Y = [(15, 127), (169, 281), (321, 433), (474, 586), (629, 744)]
LAYOUT = {
    "K": ("kids-readers.webp",
          [(45, 148), (166, 269), (287, 391), (410, 513), (531, 635), (653, 756), (774, 877), (896, 999), (1018, 1122), (1140, 1243), (1261, 1363)],
          [(40, 144), (160, 264), (275, 379), (389, 493), (505, 609), (621, 725)]),
    "P": ("portraits.webp", ICON_X, ICON_Y),
    "G": ("genre-icons.webp", ICON_X, ICON_Y),
    # The photo sheet's lower rows are squashed into ovals; each crop is
    # stretched back to a circle.
    "S": ("photos.png",
          [(14, 201), (222, 407), (429, 617), (637, 824), (845, 1032), (1053, 1239)],
          [(10, 197), (213, 399), (409, 580), (589, 745), (757, 899), (908, 1034), (1040, 1144), (1156, 1241)]),
}


def catalogue():
    script = f"const T=require({json.dumps(str(ROOT / 'js' / 'thumbs.js'))});" \
             "const pick=(l,k)=>l.map(t=>({id:t.id,sheet:t.sheet,row:t.row,col:t.col,kind:k}));" \
             "process.stdout.write(JSON.stringify([...pick(T.avatars,'avatars'),...pick(T.badges,'badges'),...pick(T.groupPictures,'groups')]))"
    return json.loads(subprocess.check_output(["node", "-e", script]))


def round_mask(size):
    scale = 4  # draw large and shrink, for a smooth edge
    mask = Image.new("L", (size * scale, size * scale), 0)
    ImageDraw.Draw(mask).ellipse((scale, scale, size * scale - scale, size * scale - scale), fill=255)
    return mask.resize((size, size), Image.LANCZOS)


def main():
    sheets = {key: Image.open(SHEETS / name).convert("RGB") for key, (name, _, _) in LAYOUT.items()}
    mask = round_mask(SIZE)
    counts = {}
    for t in catalogue():
        dest = ROOT / "img" / t["kind"] / f"{t['id']}.webp"
        if dest.exists() and "--force" not in sys.argv:
            continue
        _, xs, ys = LAYOUT[t["sheet"]]
        (x0, x1), (y0, y1) = xs[t["col"]], ys[t["row"]]
        crop = sheets[t["sheet"]].crop((x0, y0, x1, y1)).resize((SIZE, SIZE), Image.LANCZOS)
        crop = crop.filter(ImageFilter.UnsharpMask(radius=1.5, percent=50, threshold=2))
        out = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
        out.paste(crop, (0, 0), mask)
        folder = ROOT / "img" / t["kind"]
        folder.mkdir(parents=True, exist_ok=True)
        out.save(folder / f"{t['id']}.webp", quality=82, method=4)
        counts[t["kind"]] = counts.get(t["kind"], 0) + 1
    print(", ".join(f"{n} {k}" for k, n in counts.items()))


if __name__ == "__main__":
    main()
