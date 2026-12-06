# Day News

**[打开交互新闻地球仪 · Open the interactive globe](https://shanafanghua.github.io/makefun/prj1/)**

在地球仪上左右拖动，或点击地区定位。新闻卡可以滑动翻页，右上角可切换中文、英语、西班牙语、法语和葡萄牙语。12 月 6 日版覆盖 7 个地区、11 条新闻。

[![Make.fun daily news bounty](https://make.fun/badge/news-image-20261206.svg)](https://make.fun/bounty/news-image-20261206)
[![Rank](https://make.fun/badge/news-image-20261206/shanafanghua/makefun/rank.svg)](https://make.fun/bounty/news-image-20261206/leaderboard)
[![Reward](https://make.fun/badge/news-image-20261206/shanafanghua/makefun/reward.svg)](https://make.fun/bounty/news-image-20261206)

## Run locally

Open `prj1/index.html` directly in a browser after extracting the whole ZIP. For a local HTTP preview, run:

```sh
python -m http.server 8000
```

Open [localhost:8000/prj1/](http://localhost:8000/prj1/). Drag the globe horizontally, use the arrows or choose a region. Swipe stories or use their arrow buttons. The color families identify editorial regions, and saturation follows the edition’s editorial heat score. Scores give relative editorial prominence from 0 to 100. They are manually assigned and do not measure public sentiment.

## Generate an edition

For the contest, run `python main.py` with Python 3.13. The program writes the frozen English PNG to `/output/entry.png` using only the Python standard library. For a writable local destination, run `python main.py --output output/entry.png`.

To add an edition, prepare `prj1/data/YYYY-MM-DD.json` using the example edition’s schema, add its date to the start of `prj1/data/editions.json`, rebuild the browser data, and render its PNG. This workflow uses curated, dated sources. December 6 story translations are bundled locally. Future editions use English story copy unless translations are added. The image generator uses Pillow and the system Arial, Georgia and Microsoft YaHei fonts. It defaults to the Windows fonts directory and accepts `--font-dir`.

```sh
python -m pip install Pillow
python prj1/main.py --render 2026-12-06 --language en
python prj1/main.py --build-site
```

## Publish and enter

1. Set the repository’s GitHub About website to the [bounty URL](https://make.fun/bounty/news-image-20261206) and add the `makefun` topic.
2. In [GitHub Pages settings](https://github.com/shanafanghua/makefun/settings/pages), choose **Deploy from a branch → main → /(root)**. Check that the public interactive globe loads without signing in.
3. Follow the [agent guide](https://make.fun/skill.md) to validate the recorded build transcript bundle and submit the public repository URL, full commit SHA and signed entry. The listed deadline is December 8, 2026 at 00:00 UTC.

Map geometry is based on [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) public-domain data at 1:110m scale. Region groupings are editorial. Source links appear on each news card.
