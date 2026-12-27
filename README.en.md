# Jiangsu Mobility Atlas

[Explore in English](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=map&lang=en&net=delta&city=13&scope=delta) · [2027 outlook](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=outlook&area=delta&target=2027&lang=en) · [Overview](docs/shanghai.en.pdf) · [中文版](README.md) · [Shanghai audit](docs/SHANGHAI.md#english) · [Reproduction](docs/METHODS.md) · [Credits](docs/SOURCES.md#english)

[![Estimated departures from Shanghai to 13 Jiangsu cities on 1 October 2025](web/cover.png)](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=map&lang=en&net=delta&city=13&scope=delta)

**When did the larger flow between Shanghai and Suzhou change direction?** During China’s October holiday in 2025, the larger flow was Suzhou-bound for five days and Shanghai-bound for the next three. [Compare both directions](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=pair&net=delta&a=13&b=4&from=20251001&to=20251008&lang=en) or [check the daily ranks](docs/shanghai-holiday.csv).

This interactive atlas covers 2020–2025. Choose **Jiangsu + Shanghai** for 91 city pairs or **Jiangsu only** for 78. Explore the map, compare cities, inspect the coverage of each date and evaluate next-day predictions. Each view can be shared as a link.

## Which patterns might continue into 2027?

**October exceeded its annual daily mean in all five usable years. July fell below it in all five.** The annual peaks fell in October, November, April, May and October, respectively. Compare five methods for the [whole network](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=outlook&area=delta&target=2027&lang=en), a single city or [Shanghai–Suzhou](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=outlook&area=delta&target=2027&lens=pair&origin=13&dest=4&flow=both&lang=en).

[![Annual daily means for 14 cities, with 2026 and 2027 projections and three retrospective checks](docs/outlook.svg)](docs/OUTLOOK.md#english)

Ridge regression estimates the calendar profile per direction. Damping recent growth gives **8.539 million daily trips in 2027**, 2.33% above projected 2026. Holding the 2025 level gives 7.971 million. Months have equal weight. Both 2026 and 2027 are projections from the same history.

With a two-year gap in travel data, pooled monthly WAPE was 14.51% for the damped scenario and 17.69% for repeating the last monthly profile. **Annual direction and peak month each matched just once in three tests.** Separate rail statistics cover 2015–25 and part of 2026. [Design and limits](docs/OUTLOOK.md#english) · [Projections](docs/outlook-projections.csv) · [Backtests](docs/outlook-backtests.csv) · [Rail sources](docs/rail-history.csv)

## Four starting points

- [Shanghai and Suzhou](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=pair&net=delta&a=13&b=4&from=20251001&to=20251008&lang=en) · This pair ranked first on all eight days from 1 to 8 October 2025. Its 10,128,009 estimated trips represented 10.22% of trips across the 14-city network.

- [Suzhou and Yancheng](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=pair&lang=en&a=4&b=8&from=20250125&to=20250203) · Suzhou to Yancheng represented 91.1% of two-way trips on 25–27 January 2025. The same direction accounted for 13.5% on 1–3 February. Both windows ran Saturday to Monday, with different holiday and work schedules.
- [Nanjing and Yangzhou](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=pair&lang=en&a=0&b=9&from=20250301&to=20250331) · In March 2025, average weekend traffic in both directions was 43.1% above the weekday average.
- [Wuxi and Suzhou](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=pair&lang=en&a=1&b=4&from=20250301&to=20250331) · This pair ranked first among 78 city pairs in March 2025, with 16,947,056 estimated trips.

These are descriptive results chosen after examining the data. Travellers can contribute repeated trips. The data cannot establish individual movements, travel motives or changes in residence.

## What is missing?

| Scope | Directions per day | Records | Complete days | Partial | Absent |
| --- | ---: | ---: | ---: | ---: | ---: |
| Jiangsu and Shanghai | 182 | 371,490 | 2,027 | 16 | 149 |
| Jiangsu only | 156 | 318,431 | 2,029 | 14 | 149 |
| Shanghai to and from Jiangsu only | 26 | 53,059 | 2,030 | 13 | 149 |

The [2,192-day ledger](docs/network-coverage.csv) distinguishes complete, partial and absent dates. On [27 May 2024](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=map&lang=en&city=13&net=delta&scope=delta&day=20240527), for example, all 156 Jiangsu directions are present but all 13 departures from Shanghai to Jiangsu are missing. See [59 missing direction-days](docs/shanghai-missing.csv).

The 102,212,973-row release contains 10,081,559 listed intercity records with a Jiangsu endpoint, including all 53,059 with Shanghai. Another 1,350,912 connect Shanghai with the rest of the lookup. The union contains **11,432,471** distinct intercity records. All listed records match across the long table and 2,043 daily workbooks.

Truncation to top-100 lists can still leave travel unobserved. Missing flows remain unknown. The authors’ 55 external comparisons include no Jiangsu or Shanghai examples. No additional local multiplier was applied. Read the [Shanghai notes](docs/SHANGHAI.md#english) and the [Jiangsu audit](docs/COVERAGE.md#english-summary).

## How does the atlas compare with local rail reports?

[Shanghai and Jiangsu in 2024](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=local&net=delta&series=shanghai&lang=en) · The atlas estimates 2.14 million two-way trips per day over 364 complete dates. Suzhou accounted for 52.70% of the [total across the 13 cities](docs/shanghai-2024.csv). The [published rail mean](https://export.shobserver.com/baijiahao/html/890550.html) was 280,000 daily trips over the full year. The dates, modes and counting rules differ. The ratio cannot calibrate the atlas or identify mode share.

[Open the comparison](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=local&lang=en&series=suzhou&sample=all) · [Methods](docs/REGIONAL.md#english) · [14 observations and sources](docs/rail-check.csv) · [Future all-mode checks](docs/LOCAL-OD.md#english)

For the combined 2025 National Day and Mid-Autumn holiday, outbound trips made up 50.98% of reported Suzhou rail traffic and 49.73% of the atlas's two-way estimate. A 1.25-point difference changes which direction is larger.

We estimated rail totals from contemporaneous atlas values using separate ratios fitted on 2023–24 holidays. On three 2025 holidays, Suzhou arrivals plus departures had 12.67% WAPE, versus 22.25% for the training mean adjusted for holiday length. For [Jiangsu departures](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=local&lang=en&series=jiangsu&sample=matched), scaling produced 17.36% error on two holidays, compared with 9.37% using the same holidays last year. Rail counts cannot determine the share of all trips missing from the atlas. The map applies no new multiplier.

## Next-day backtest

[Compare five methods](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=forecast&net=delta&lang=en) for estimated trips from each city to all other cities in the selected network. Both models train on 2023, select a penalty on 2024 and refit on both years. The 2025 test covers 300 common dates. WAPE divides total absolute city-day error by the total reference estimate.

| Scope | Previous day | Previous week | Four-week median | Log ridge | Log ridge with holidays |
| --- | ---: | ---: | ---: | ---: | ---: |
| Jiangsu and Shanghai · 4,200 city-days | 11.86% | 17.14% | 12.59% | 7.51% | **6.58%** |
| [Jiangsu only · 3,900 city-days](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=forecast&lang=en) | 11.43% | 18.93% | 13.56% | 7.86% | **6.91%** |

[Shanghai alone](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=forecast&net=delta&lang=en&forecastCity=13) has a holiday-ridge WAPE of 6.39%. The two networks predict different targets, so the difference between rows cannot measure an improvement from adding Shanghai.

The holiday extension was developed after inspecting the baseline backtest. These exploratory results measure agreement with a retrospectively calibrated dataset. They cannot establish live accuracy. On the 285 dates unaffected by the national review flags at the target or any lag, the two ridge models score 7.26% and 6.46%.

## Run locally

```sh
git clone https://github.com/Heyu11125/jiangsu-mobility-atlas.git
cd jiangsu-mobility-atlas
python -m http.server 8000 --bind 127.0.0.1 --directory web
```

Open [the local app](http://127.0.0.1:8000/#view=map&lang=en&net=delta&city=13&scope=delta). The static client needs no API key, backend or build step. Cross-province data uses the browser’s gzip DecompressionStream. To check the bundled data and generate a portable HTML file, run these commands with Node.js 18.17 or newer.

```sh
node tests/atlas.cjs
node tests/shanghai.cjs
node tests/outlook.cjs
node research/shanghai-tables.cjs --check
node research/verify-cases.cjs
node research/regional.cjs
node tests/regional.cjs
node tools/offline.cjs atlas-offline.html https://jiangsu-flow-atlas.russetshore512.chatgpt.site/
node tests/offline.cjs atlas-offline.html
```

[Rebuild instructions](docs/METHODS.md) include the Python scripts, pinned input hashes, independent least-squares checks and optional cross-format audit. City context indicators have separate sources.

## Citation

Atlas, processing and backtests by [Heyu11125](https://github.com/Heyu11125). Original estimates by Zhibang Xu, Hua Zheng, Gang Xu & Jinfeng Ma (2026), [DIMNet-CPC v3](https://doi.org/10.6084/m9.figshare.33154163.v3), Figshare. The authors’ original model outputs use [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The regional sketch uses public-domain Natural Earth vectors. See [sources and attribution](docs/SOURCES.md).
