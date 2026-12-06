"""Render dated news posters or write the frozen contest entry."""
from __future__ import annotations

import argparse
import json
import os
import shutil
from functools import lru_cache
from pathlib import Path

ROOT = Path(__file__).resolve().parent
ENTRY_DATE = "2026-12-06"
WIDTH = 1024
SCALE = 2
PAPER = "#f7f4eb"
INK = "#172924"
MUTED = "#4e6158"
ACCENT = "#a34432"


def read_json(path: str):
    return json.loads((ROOT / "data" / path).read_text(encoding="utf-8"))


def build_site_data() -> None:
    """Package the same news data for direct filesystem and web previews."""
    dates = read_json("editions.json")
    payload = {
        "dates": dates,
        "editions": {date: read_json(f"{date}.json") for date in dates},
        "languages": read_json("languages.json"),
        "world": read_json("world.json"),
    }
    encoded = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    destination = ROOT / "data" / "site-data.js"
    destination.write_text(f"window.DAY_NEWS_DATA = {encoded};\n", encoding="utf-8", newline="\n")


def geography(lon: float, lat: float) -> tuple[float, float]:
    return 46 + (lon + 180) * 932 / 360, 442 - lat * 1.48


def blend(color: str, heat: int) -> tuple[int, int, int]:
    return tuple(round(225 + (int(color[i:i + 2], 16) - 225) * heat / 100)
                 for i in (1, 3, 5))


def paint_edition(date: str, lang: str, path: Path, fonts: Path) -> None:
    from PIL import Image, ImageDraw, ImageFont

    edition = read_json(f"{date}.json")
    language = read_json("languages.json")[lang]
    ui = language["ui"]
    features = read_json("world.json")
    regions = edition["regions"]
    by_id = {region["id"]: region for region in regions}
    image = Image.new("RGB", (WIDTH * SCALE, WIDTH * SCALE), PAPER)
    draw = ImageDraw.Draw(image)

    @lru_cache
    def font(size: int, style: str):
        if lang == "zh":
            name = "msyh.ttc" if style == "body" else "msyhbd.ttc"
        else:
            name = {"body": "arial.ttf", "bold": "arialbd.ttf", "serif": "georgiab.ttf"}[style]
        return ImageFont.truetype(str(fonts / name), size * SCALE)

    def points(coords):
        return [(round(x * SCALE), round(y * SCALE)) for x, y in coords]

    def shape(box, fill, radius=0, outline=None):
        draw.rounded_rectangle(points([(box[0],box[1]),(box[2],box[3])]), radius=radius*SCALE,
                               fill=fill, outline=outline, width=SCALE)

    def text(x, y, value, size, color=INK, style="body"):
        draw.text((x * SCALE, y * SCALE), value, font=font(size, style), fill=color, anchor="lt")

    def line(coords, color, width=1):
        draw.line(points(coords), fill=color, width=width*SCALE)

    def fit(value, width, size, style):
        while draw.textlength(value, font=font(size, style)) > width * SCALE and size > 8:
            size -= 1
        return size

    def wrap(value, width, size, style):
        separator = "" if lang == "zh" else " "
        units = list(value) if lang == "zh" else value.split()
        output = []
        current = ""
        for unit in units:
            candidate = current + (separator if current else "") + unit
            if current and draw.textlength(candidate, font=font(size, style)) > width * SCALE:
                output.append(current)
                current = unit
            else:
                current = candidate
        return output + [current]

    def paragraph(x, y, value, width, size, height, style="body", color=INK):
        while True:
            rows = wrap(value, width, size, style)
            spacing = size + (5 if lang == "zh" else 4)
            if spacing * len(rows) <= height:
                break
            size -= 1
            if size < 9:
                raise ValueError(f"Text cannot fit: {value}")
        for row in rows:
            text(x, y, row, size, color, style)
            y += spacing

    offset = 0
    region_ids = ["na","eu","as","sa","af","me","oc"]
    for index, region in enumerate(regions):
        region["label"] = language["regions"][region_ids.index(region["id"])]
        region["number"] = index + 1
        for story in region["stories"]:
            if date == ENTRY_DATE and "stories" in language:
                story["title"], story["summary"] = language["stories"][offset]
            offset += 1

    shape((0, 0, 1023, 8), ACCENT)
    draw.ellipse(points([(39,32),(55,48)]), fill=ACCENT)
    draw.ellipse(points([(44,37),(50,43)]), fill=PAPER)
    text(67, 30, "DAY NEWS", 22, INK, "bold")
    date_label = date + "  /  UTC"
    text(810, 33, date_label, 18, MUTED, "bold")
    line([(39,64),(985,64)], "#aebbb0")
    text(37, 81, ui[0], fit(ui[0], 945, 71, "serif"), INK, "serif")
    count = f'{offset} {ui[10]}   /   {len(regions)} {ui[11]}'
    text(41, 166, ui[2].upper() + "     •     " + count, 16, MUTED, "bold")

    lead = max(regions, key=lambda region: region["heat"])
    story = lead["stories"][0]
    shape((39, 202, 985, 302), "#e9ded0", 10)
    shape((39, 210, 44, 294), ACCENT, 3)
    text(56, 214, f'{lead["number"]:02d}  {lead["label"].upper()}   /   {ui[23].upper()}', 13, ACCENT, "bold")
    text(56, 237, story["title"], fit(story["title"], 905, 27, "serif"), INK, "serif")
    paragraph(56, 272, story["summary"], 765, 15, 25, color=MUTED)
    text(841, 273, story["source"], 14, ACCENT, "bold")

    shape((39, 314, 985, 557), "#e7eee6", 9)
    map_image = Image.new("RGBA", image.size)
    map_draw = ImageDraw.Draw(map_image)
    for latitude in (-45, -15, 15, 45):
        x1, y = geography(-180, latitude)
        x2, _ = geography(180, latitude)
        map_draw.line(points([(x1,y),(x2,y)]), fill="#c5d5ca", width=SCALE)
    for longitude in range(-150, 180, 30):
        x, y1 = geography(longitude, 86)
        _, y2 = geography(longitude, -65)
        map_draw.line(points([(x,y1),(x,y2)]), fill="#c5d5ca", width=SCALE)
    for region_id, kind, geometry in features:
        if region_id == "other":
            continue
        region = by_id.get(region_id)
        color = blend(region["color"], region["heat"]) if region else "#cbd4cc"
        for polygon in [geometry] if kind == "Polygon" else geometry:
            for index, ring in enumerate(polygon):
                coords = points([geography(lon, lat) for lon, lat in ring])
                map_draw.polygon(coords, fill=color if index == 0 else "#e7eee6", outline="#eff2e9")
    clip = (40*SCALE,315*SCALE,984*SCALE,556*SCALE)
    clipped_map = map_image.crop(clip)
    image.paste(clipped_map, clip[:2], clipped_map)
    for region in regions:
        x, y = geography(*region["position"])
        marker_x, marker_y = x, y
        if region["id"] == "eu":
            marker_y -= 11
        if region["id"] == "as":
            marker_x += 18
            marker_y -= 20
        line([(x,y),(marker_x,marker_y)], region["color"])
        draw.ellipse(points([(marker_x-11,marker_y-11),(marker_x+11,marker_y+11)]),
                     fill=region["color"], outline="white", width=SCALE)
        text(marker_x-4,marker_y-6,str(region["number"]),13,"white","bold")
    text(53, 534, ui[5] + "  •  " + ui[6] + " → " + ui[7], 12, MUTED, "bold")

    secondary = [region for region in regions if region is not lead]
    for idx, region in enumerate(secondary):
        col, row = idx % 3, idx // 3
        x, y = 39 + col * 319, 570 + row * 157
        story = region["stories"][0]
        shape((x, y, x+308, y+147), "#fffdf7", 8, "#dbded2")
        shape((x+1, y+8, x+4, y+139), region["color"], 2)
        label = f'{region["number"]:02d}  {region["label"].upper()}   /   {region["heat"]}'
        text(x+13, y+12, label, 13, MUTED, "bold")
        paragraph(x+13, y+35, story["title"], 282, 20, 49, "serif")
        paragraph(x+13, y+85, story["summary"], 282, 14, 42, color=MUTED)
        text(x+13, y+129, story["source"] + "  ·  " + date[5:], 11, ACCENT, "bold")

    extra = [story for region in regions for story in region["stories"][1:]]
    for i, story in enumerate(extra[:4]):
        x, y = 42 + i % 2 * 477, 893 + i // 2 * 38
        line([(x,y),(x+455,y)], "#cbd2c7")
        text(x, y+5, story["title"], fit(story["title"], 453, 14, "bold"), INK, "bold")
        text(x, y+22, story["source"] + "  ·  " + date[5:], 10, MUTED)

    line([(39,976),(985,976)], "#aebbb0")
    text(39,986,ui[8],fit(ui[8], 900, 12, "body"), MUTED)
    image = image.resize((WIDTH,WIDTH), Image.Resampling.LANCZOS)
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, format="PNG", optimize=True)
    if path.stat().st_size > 1_048_576:
        raise ValueError(f"{path} exceeds 1 MiB")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=None)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--render", metavar="YYYY-MM-DD", help="Render a dated JSON edition instead of copying the entry.")
    mode.add_argument("--build-site", action="store_true", help="Rebuild the browser data after editing news JSON.")
    parser.add_argument("--language", default="en")
    parser.add_argument("--font-dir", type=Path, default=Path(os.environ.get("WINDIR", "C:/Windows")) / "Fonts")
    args = parser.parse_args()

    if args.build_site:
        build_site_data()
    elif args.render:
        from datetime import date
        edition_date = date.fromisoformat(args.render).isoformat()
        suffix = "" if args.language == "en" else "-" + args.language
        output = args.output or ROOT / "editions" / f"{edition_date}{suffix}.png"
        paint_edition(edition_date,args.language,output,args.font_dir)
    else:
        output = args.output or Path("/output/entry.png")
        output.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(ROOT / "editions" / f"{ENTRY_DATE}.png", output)


if __name__ == "__main__":
    main()
