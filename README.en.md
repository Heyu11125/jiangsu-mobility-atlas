# Jiangsu Mobility Atlas

[Explore in English](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=map&lang=en) · [中文版](README.md) · [One-page portfolio in Chinese](docs/portfolio.pdf) · [Coverage audit](docs/COVERAGE.md#english-summary) · [Reproduction](docs/METHODS.md) · [Credits](docs/SOURCES.md#english)

[![Estimated departures from Nanjing to the other twelve Jiangsu cities on 1 October 2025](web/cover.png)](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=map&lang=en)

Which way did travel shift around Spring Festival? Explore six years of daily intercity trip estimates in Jiangsu, China. The atlas links an interactive flow map to pair comparisons, city statistics, a next-day backtest and date-level data quality checks. Every view has a shareable link.

## Three starting points

- [Suzhou and Yancheng](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=pair&lang=en&a=4&b=8&from=20250125&to=20250203) · Suzhou to Yancheng represented 91.1% of two-way trips on 25–27 January 2025. The same direction accounted for 13.5% on 1–3 February. Both windows ran Saturday to Monday, with different holiday and work schedules.
- [Nanjing and Yangzhou](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=pair&lang=en&a=0&b=9&from=20250301&to=20250331) · In March 2025, average weekend traffic in both directions was 43.1% above the weekday average.
- [Wuxi and Suzhou](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=pair&lang=en&a=1&b=4&from=20250301&to=20250331) · This pair ranked first among 78 city pairs in March 2025, with 16,947,056 estimated trips.

These are descriptive results chosen after examining the data. Travellers can contribute repeated trips. The data cannot establish individual movements, travel motives or changes in residence.

## What is missing?

The project filters the 102,212,973-row DIMNet-CPC v3 release to 10,081,559 intercity records with a Jiangsu endpoint inside the published lookup. Of these, 318,431 are within Jiangsu and 9,763,128 are cross-province. Another 113,269 unlisted records are counted separately and eight self-links are excluded. Every listed record matched across the Parquet file and all 2,043 daily workbooks. The map’s daily query function returned the expected values and gaps across 56,992 queries. A recorded route is a nationally calibrated estimate. Links absent from both top-100 lists remain unknown.

All 156 directed links within Jiangsu are present on 2,029 of 2,192 calendar days. Fourteen days are partial and 149 are absent. [Inspect a partial date](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=map&lang=en&day=20250522) or [download daily coverage](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=about&lang=en). The authors’ 55 external validation records include no Jiangsu examples. No additional provincial multiplier has been assumed. The [daily share and ranking checks](docs/COVERAGE.md#english-summary) also show which conclusions survive a change in the national scale.

## How does the atlas compare with local rail reports?

[Open the comparison](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=local&lang=en&series=suzhou&sample=all) · [Methods](docs/REGIONAL.md#english) · [14 observations and sources](docs/rail-check.csv) · [Future all-mode checks](docs/LOCAL-OD.md#english)

For the combined 2025 National Day and Mid-Autumn holiday, outbound trips made up 50.98% of reported Suzhou rail traffic and 49.73% of the atlas's two-way estimate. A 1.25-point difference changes which direction is larger.

We estimated rail totals from contemporaneous atlas values using separate ratios fitted on 2023–24 holidays. On three 2025 holidays, Suzhou arrivals plus departures had 12.67% WAPE, versus 22.25% for the training mean adjusted for holiday length. For [Jiangsu departures](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=local&lang=en&series=jiangsu&sample=matched), scaling produced 17.36% error on two holidays, compared with 9.37% using the same holidays last year. Rail counts cannot determine the share of all trips missing from the atlas. The map applies no new multiplier.

## Next-day backtest

[Compare five methods](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=forecast&lang=en) on departures to the other twelve cities. Each fit uses 2023 for training and 2024 for penalty selection. A fixed refit on both years predicts 300 eligible dates in 2025, giving 3,900 city-days. WAPE is the sum of absolute city-day errors divided by the sum of reference estimates.

| Previous day | Previous week | Four-week median | Log ridge | Log ridge with holidays |
| ---: | ---: | ---: | ---: | ---: |
| 11.43% | 18.93% | 13.56% | 7.86% | 6.91% |

The holiday extension was developed after inspecting the baseline backtest. These exploratory results measure agreement with a retrospectively calibrated dataset. They cannot establish live accuracy. On the 285 dates unaffected by the national review flags at the target or any lag, the two ridge models score 7.26% and 6.46%.

## Run locally

```sh
git clone https://github.com/Heyu11125/jiangsu-mobility-atlas.git
cd jiangsu-mobility-atlas
python -m http.server 8000 --bind 127.0.0.1 --directory web
```

Open [the local app](http://127.0.0.1:8000/#view=map&lang=en). The static client needs no API key, backend or build step. Cross-province data uses the browser’s gzip DecompressionStream. To check the bundled data and generate a portable HTML file, run these commands with Node.js 18.17 or newer.

```sh
node tests/atlas.cjs
node research/verify-cases.cjs
node research/regional.cjs
node tests/regional.cjs
node tools/offline.cjs atlas-offline.html https://jiangsu-flow-atlas.russetshore512.chatgpt.site/
node tests/offline.cjs atlas-offline.html
```

[Rebuild instructions](docs/METHODS.md) include the Python scripts, pinned input hashes, independent least-squares checks and optional cross-format audit. City context indicators have separate sources.

## Citation

Atlas, processing and backtests by [Heyu11125](https://github.com/Heyu11125). Original estimates by Zhibang Xu, Hua Zheng, Gang Xu & Jinfeng Ma (2026), [DIMNet-CPC v3](https://doi.org/10.6084/m9.figshare.33154163.v3), Figshare. The authors’ original model outputs use [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The regional sketch uses public-domain Natural Earth vectors. See [sources and attribution](docs/SOURCES.md).
