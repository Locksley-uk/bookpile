"""Cut individual book covers out of the cover sheet.

Usage:
    python3 tools/crop_covers.py path/to/cover-sheet.jpg

The sheet is a grid of 5 rows by 13 columns. Which cell belongs to which
book comes from js/seed.js (each book's `grid` value), read through Node.
Covers are written to img/covers/<book id>.jpg. Needs Pillow.
"""
import json
import pathlib
import subprocess
import sys

from PIL import Image, ImageOps

ROWS, COLS = 5, 13
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "img" / "covers"


def cover_grid():
    script = "global.localStorage={getItem(){return null},setItem(){}};" \
             f"const S=require({json.dumps(str(ROOT / 'js' / 'seed.js'))});" \
             "process.stdout.write(JSON.stringify(S.coverGrid()))"
    return json.loads(subprocess.check_output(["node", "-e", script]))


def column_bounds(img, axis, count):
    """Find where each cover starts and ends along one axis.

    The gaps between covers are dark all the way across the sheet, so the
    mean brightness of each pixel column (or row) drops at every gap. Runs
    of brighter columns are the covers. If that does not give exactly
    `count` runs, fall back to an even split.
    """
    grey = ImageOps.grayscale(img)
    w, h = grey.size
    px = grey.load()
    length, other = (w, h) if axis == 0 else (h, w)
    step = max(1, other // 300)
    profile = []
    for i in range(length):
        vals = [px[i, j] if axis == 0 else px[j, i] for j in range(0, other, step)]
        profile.append(sum(vals) / len(vals))
    ordered = sorted(profile)
    low, mid = ordered[len(ordered) // 20], ordered[len(ordered) // 2]
    threshold = low + (mid - low) * 0.5
    runs, start = [], None
    for i, v in enumerate(profile + [-1]):
        if v > threshold and start is None:
            start = i
        elif v <= threshold and start is not None:
            if i - start > length / count * 0.4:  # ignore thin bright specks
                runs.append((start, i))
            start = None
    if len(runs) == count:
        return runs
    print(f"Could not find {count} clear edges along axis {axis} (found {len(runs)}); using an even split.", file=sys.stderr)
    cell = length / count
    inset = cell * 0.06
    return [(int(k * cell + inset), int((k + 1) * cell - inset)) for k in range(count)]


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    sheet = Image.open(sys.argv[1]).convert("RGB")
    xs = column_bounds(sheet, 0, COLS)
    ys = column_bounds(sheet, 1, ROWS)
    OUT.mkdir(parents=True, exist_ok=True)
    for book_id, row, col in cover_grid():
        x0, x1 = xs[col]
        y0, y1 = ys[row]
        # trim a few pixels so no gap or neighbouring cover shows at the edge
        pad_x, pad_y = max(1, (x1 - x0) // 60), max(1, (y1 - y0) // 60)
        cover = sheet.crop((x0 + pad_x, y0 + pad_y, x1 - pad_x, y1 - pad_y))
        cover.save(OUT / f"{book_id}.jpg", quality=90, optimize=True)
        print(f"{book_id}: {cover.size[0]}x{cover.size[1]}")


if __name__ == "__main__":
    main()
