"""Cut the book covers out of the two cover sheets in img/sheets/.

Usage:
    python3 tools/crop_covers.py

Each book's `grid` value in js/seed.js and js/kids-books.js says which sheet
and which cell its cover is in: sheet "A" is covers.webp (adult books, 5 rows
by 13 columns) and "K" is kids-covers.webp (children's books, 5 rows by 7
columns). Covers are written to img/covers/<book id>.jpg. Needs Pillow.

The cover edges below were measured by eye on each 1408 x 768 sheet; the
backgrounds are too busy for reliable automatic detection. If a sheet is
replaced with a larger copy of the same image, the edges are scaled to fit.
"""
import json
import pathlib
import subprocess

from PIL import Image, ImageFilter

ROOT = pathlib.Path(__file__).resolve().parent.parent
SHEETS = ROOT / "img" / "sheets"
OUT = ROOT / "img" / "covers"
MEASURED_SIZE = (1408, 768)
# height of the genre band at the top of each adult cover, in measured-sheet pixels
GENRE_BAND = 15

LAYOUT = {
    "A": ("covers.webp",
          [(17, 103), (118, 208), (222, 314), (331, 422), (439, 531), (548, 641), (657, 750),
           (766, 859), (875, 968), (983, 1076), (1091, 1183), (1198, 1290), (1302, 1391)],
          [(14, 155), (170, 307), (321, 457), (471, 606), (621, 757)]),
    "K": ("kids-covers.webp",
          [(92, 255), (263, 427), (432, 594), (608, 764), (797, 962), (976, 1140), (1145, 1313)],
          [(56, 180), (190, 313), (324, 448), (459, 583), (594, 718)]),
}


def cover_grid():
    script = "global.localStorage={getItem(){return null},setItem(){}};" \
             f"global.KidsBooks=require({json.dumps(str(ROOT / 'js' / 'kids-books.js'))});" \
             f"const S=require({json.dumps(str(ROOT / 'js' / 'seed.js'))});" \
             "process.stdout.write(JSON.stringify(S.coverGrid()))"
    return json.loads(subprocess.check_output(["node", "-e", script]))


def main():
    sheets = {}
    OUT.mkdir(parents=True, exist_ok=True)
    for book_id, sheet_key, row, col in cover_grid():
        name, xs, ys = LAYOUT[sheet_key]
        if sheet_key not in sheets:
            sheets[sheet_key] = Image.open(SHEETS / name).convert("RGB")
        sheet = sheets[sheet_key]
        sx, sy = sheet.width / MEASURED_SIZE[0], sheet.height / MEASURED_SIZE[1]
        (x0, x1), (y0, y1) = xs[col], ys[row]
        # trim a few pixels so no shelf or neighbouring cover shows at the edge
        pad = 3 if sheet_key == "K" else 1
        # Adult covers on sheet A carry a genre label in a band across the top
        # ("MYSTERY", "SCI-FI"); the site shows the genre itself, so cut it off.
        top = GENRE_BAND if sheet_key == "A" else 0
        box = (round((x0 + pad) * sx), round((y0 + pad + top) * sy), round((x1 - pad) * sx), round((y1 - pad) * sy))
        cover = sheet.crop(box)
        # The source covers are small. Enlarge them 3x with a high-quality
        # filter and a light sharpen, so they look better on the book page
        # than when the browser stretches them.
        # Adult covers are shown in a 3:4 frame. The cells on the sheet differ a
        # little in width, so set each cover to exactly 3:4 (a slight change of
        # width, not a crop, so no title or author name is cut off).
        width = round(cover.height * 3 / 4) if sheet_key == "A" else cover.width
        cover = cover.resize((width * 3, cover.height * 3), Image.LANCZOS)
        cover = cover.filter(ImageFilter.UnsharpMask(radius=2, percent=70, threshold=2))
        cover.save(OUT / f"{book_id}.jpg", quality=86, optimize=True, progressive=True)
    print(f"{len(cover_grid())} covers written to img/covers/")


if __name__ == "__main__":
    main()
