# Day News

**[打开交互新闻地球仪 · Open the interactive globe](https://shanafanghua.github.io/makefun/prj1/)**

[![Make.fun daily news bounty](https://make.fun/badge/news-image-20261206.svg)](https://make.fun/bounty/news-image-20261206)
[![Rank](https://make.fun/badge/news-image-20261206/shanafanghua/makefun/rank.svg)](https://make.fun/bounty/news-image-20261206/leaderboard)
[![Reward](https://make.fun/badge/news-image-20261206/shanafanghua/makefun/reward.svg)](https://make.fun/bounty/news-image-20261206)

The interactive globe covers seven regions and eleven stories for December 6, 2026. Drag to rotate, swipe through stories, or switch among five languages.

## Preview the website

Open `index.html` directly in a browser after extracting the whole ZIP. For a local HTTP preview, run:

```sh
python -m http.server 8000
```

Open [localhost:8000](http://localhost:8000). Drag the globe horizontally, use the arrows or choose a region. Swipe stories or use their arrow buttons. The color families identify editorial regions, and saturation follows the edition’s editorial heat score. Scores give relative editorial prominence from 0 to 100. They are manually assigned and do not measure public sentiment.

## Generate an edition

For the contest, run `python main.py` with Python 3.13. The program writes the frozen English PNG to `/output/entry.png` using only the Python standard library. For a writable local destination, run `python main.py --output output/entry.png`.

To add an edition, prepare `data/YYYY-MM-DD.json` using the example edition’s schema, add its date to the start of `data/editions.json`, rebuild the browser data, and render its PNG. This workflow uses curated, dated sources. December 6 story translations are bundled locally. Future editions use English story copy unless translations are added. The image generator uses Pillow and the system Arial, Georgia and Microsoft YaHei fonts. It defaults to the Windows fonts directory and accepts `--font-dir`.

```sh
python -m pip install Pillow
python main.py --render 2026-12-06 --language en
python main.py --build-site
```

## Publish and enter

See the [repository README](../README.md#publish-and-enter) for GitHub Pages and Make.fun submission details.

Map geometry is based on [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) public-domain data at 1:110m scale. Region groupings are editorial. Source links appear on each news card.
