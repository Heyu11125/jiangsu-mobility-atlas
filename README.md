# 江苏人口流动图谱 · Jiangsu Mobility Atlas

[在线探索](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/) · [2027 年展望](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=outlook&area=delta&target=2027) · [作品单页](docs/shanghai.pdf) · [English](README.en.md) · [上海核查](docs/SHANGHAI.md) · [复现](docs/METHODS.md) · [来源](docs/SOURCES.md)

[![2025 年 10 月 1 日，上海流向江苏 13 市的估算人次与全年趋势](web/cover.png)](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/)

**上海与苏州之间，哪天出行方向反转？** 2025 年国庆中秋假期，前五天从上海去苏州的人次更多。从 10 月 6 日起，连续三天反过来。打开[双城走势](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=pair&net=delta&a=13&b=4&from=20251001&to=20251008)可以逐日查看双向估算、差额和全网排名。

本项目以 2020–2025 年 [DIMNet-CPC v3](https://doi.org/10.6084/m9.figshare.33154163.v3) 为基础。每条线表示一天内一个方向的**估算人次**。同一个人可以多次出行。图谱无法识别个人轨迹、出行目的或定居迁移。

## 哪些规律可以延续到 2027 年？

苏沪 14 市在 2021–2025 年有一个重复出现的现象。**10 月日均每年都高于当年均值，7 月每年都低于当年均值。** 但全年最忙的月份依次是 10 月、11 月、4 月、5 月和 10 月。打开[历年对照与五种预测方案](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=outlook&area=delta&target=2027)可切换全网、单城或[沪苏双城](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=outlook&area=delta&target=2027&lens=pair&origin=13&dest=4&flow=both)。

[![2021–2025 年苏沪 14 市历史估算与两年情景，单位为百万人次每日。同比方向三次判中一次。](docs/outlook.svg)](docs/OUTLOOK.md)

每个方向用日历岭回归学习季节差异，再单独设定年度水平。若最近下半年的增速逐步衰减，2027 年日均约 **853.88 万人次**，比推算的 2026 年高 **2.33%**。维持 2025 年水平则为 797.12 万人次。这里每月等权，2026 和 2027 年均为情景推算。

同样相隔两年的三轮历史检验中，趋势延续的月度 WAPE 为 14.51%，沿用同月为 17.69%。**同比方向和最高月分别只命中 1 次**，不足以断言明年增长。另列 2015–2025 年及 2026 年部分铁路统计作长期参照。[算法与限制](docs/OUTLOOK.md) · [逐月情景](docs/outlook-projections.csv) · [回测](docs/outlook-backtests.csv) · [铁路来源](docs/rail-history.csv)

## 从四个问题开始

| 点击案例进入对应视图 | 数据能回答什么 |
| --- | --- |
| [国庆八天，上海和苏州每天都排第一吗？](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=pair&net=delta&a=13&b=4&from=20251001&to=20251008) | 这对城市连续八天在苏沪 91 对城市中居首，双向合计 **1,012.80 万人次**，占区域跨市估算量的 **10.22%**。[逐日复算](docs/shanghai-holiday.csv) |
| [春节前后，苏州和盐城之间往哪走？](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=pair&a=4&b=8&from=20250125&to=20250203) | 2025 年 1 月 25–27 日，苏州至盐城占双向合计的 **91.1%**。2 月 1–3 日降至 **13.5%**。两个窗口均为周六至周一，假期和调休安排不同。 |
| [南京和扬州的周末有多忙？](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=pair&a=0&b=9&from=20250301&to=20250331) | 2025 年 3 月，周六与周日的双向日均人次比周一至周五高 **43.1%**。 |
| [当月江苏省内哪对城市往来最多？](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=pair&a=1&b=4&from=20250301&to=20250331) | 无锡与苏州双向合计 **1,694.71 万人次**，在 78 对城市中排名第一。 |

[流向地图](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/)默认选中上海。切换到[江苏 13 市](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=map&city=0&dir=out&scope=province&day=20251001)可复看省内结果。地图、双城分析、[城市对照](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=cities&net=delta&city=13&year=2024&metric=population)和[回测](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=forecast&net=delta)分别按所选范围计算。中文和英文界面都能分享当前视图并导出 CSV。

## 这些数据有多完整？

| 范围 | 每日方向 | 有记录的方向合计 | 完整日 | 部分缺失日 | 整日缺失 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 苏沪 14 市 | 182 | 371,490 | 2,027 | 16 | 149 |
| 江苏 13 市 | 156 | 318,431 | 2,029 | 14 | 149 |
| 仅上海与江苏之间 | 26 | 53,059 | 2,030 | 13 | 149 |

- 六年共 2,192 个自然日。完整日要求相应方向都有值。缺失保留为未知。[2024 年 5 月 27 日](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=map&net=delta&city=13&dir=out&scope=delta&day=20240527)江苏省内齐全，上海发往江苏的 13 个方向却都缺失。[逐日核对](docs/network-coverage.csv) · [沪苏间缺失的 59 个方向日](docs/shanghai-missing.csv)
- 原始长表有 102,212,973 行。名录内涉苏异地记录 10,081,559 条已经包含上海与江苏之间的记录。另加入上海与其他地区间的 1,350,912 条，合计 **11,432,471 条**。已与六个年度压缩包里的 2,043 张日表逐行比对，名录内记录一致。
- 上游使用逐日全国换算系数。55 项外部对照中没有江苏或上海样本。榜单截断仍可能漏掉出行，图谱没有再次放大人次。[上海口径与倍率分析](docs/SHANGHAI.md) · [江苏原版核查](docs/COVERAGE.md) · [江苏原版作品单页](docs/portfolio.pdf)

## 铁路客流能核验图谱吗？

[沪苏往来](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=local&net=delta&series=shanghai)　·　[苏州和全省假期检验](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=local&series=suzhou&sample=all)　·　[研究简报](docs/regional.pdf)　·　[逐条来源](docs/REGIONAL.md)

2024 年，在沪苏 26 个方向都有记录的 364 天里，上海与江苏双向日均估算 **213.92 万人次**，其中苏州占 **52.70%**。[逐市分项](docs/shanghai-2024.csv)可以复算。[上海交通报告](https://export.shobserver.com/baijiahao/html/890550.html)公布的全年沪苏铁路日均到发量为 28.0 万人次。交通方式、计数规则和分母不同，两者的比值不能用来修正图谱。

2025 年国庆中秋，苏州铁路发送占到发量 **50.98%**，图谱中出发占双向估算的 **49.73%**。两者仅差 1.25 个百分点，主方向却相反。接近平衡时，报告占比比只写流入或流出更有用。

项目用 14 条地方铁路通报做了一次外部对照。用 2023–2024 年假期拟合比例，再把 2025 年同期的图谱出行量换算成铁路客流，与实际通报比较。

| 2025 年检验 | 假期数 | 图谱换算误差 | 训练期日均法 | 上年同节日均法 |
| --- | ---: | ---: | ---: | ---: |
| 苏州到发 | 3 | 12.67% | 22.25% | 春节缺少可比值 |
| 苏州到发，有上年对照 | 2 | 3.18% | 10.47% | 4.76% |
| [全省发送](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=local&series=jiangsu&sample=matched) | 2 | 17.36% | 22.77% | 9.37% |

表中为 WAPE，越低越好。全省的清明、五一都以上年同节法更准。铁路统计与跨市全方式出行有口径差异，这些误差不能代表地图真实精度，也无法推算全省漏报比例。[同口径核验工具](docs/LOCAL-OD.md)可用于将来取得的独立逐日客流。

## 次日回测

预测每个城市前往所选区域内其他城市的次日估算人次。两个范围分别用 2023 年训练，2024 年选参数，合并两年重拟合。2025 年有相同的 300 个可评估日。下表为城市日 WAPE。

| 范围 | 前一日 | 上周同日 | 四周同日中位数 | 基础岭回归 | 节假日岭回归 |
| --- | ---: | ---: | ---: | ---: | ---: |
| [苏沪 14 市 · 4,200 城市日](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=forecast&net=delta) | 11.86% | 17.14% | 12.59% | 7.51% | **6.58%** |
| [江苏 13 市 · 3,900 城市日](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=forecast) | 11.43% | 18.93% | 13.56% | 7.86% | **6.91%** |

[上海单市](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=forecast&net=delta&forecastCity=13)的节假日模型 WAPE 为 **6.39%**。苏沪和江苏的预测目标不同，不能把两行差值解释为加入上海带来的改进。

节假日版本在检查原回测后设计，结果属于探索性比较。参考值本身是事后校准的估算，误差只描述模型与这些估算之间的差异。[查看实验设计与敏感性检查](docs/METHODS.md)

## 本地运行

```sh
git clone https://github.com/Heyu11125/jiangsu-mobility-atlas.git
cd jiangsu-mobility-atlas
python -m http.server 8000 --bind 127.0.0.1 --directory web
```

在现代浏览器打开 [本地页面](http://127.0.0.1:8000/)。静态站点无需密钥、数据库或前端构建。跨省数据按需解压，需要浏览器支持 `DecompressionStream`。

使用 Node.js 18.17 或更新版本检查已提交的数据、重算四个案例并生成单文件离线版。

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

| 目录 | 内容 |
| --- | --- |
| [web](web/) | Canvas 底图、SVG 流向、双语视图与经过筛选的数据 |
| [research](research/) | 数据提取、缺失与极值检查、案例复算、模型和独立验证 |
| [tests](tests/) | 浏览器共用算法、数据完整性与回测一致性检查 |
| [tools](tools/) | 区域底图、分享封面和离线单文件生成 |
| [docs](docs/) | 核查报告、复现步骤和使用范围 |

## 引用

图谱、筛选与回测由 [Heyu11125](https://github.com/Heyu11125) 整理。原始模型输出来自 Zhibang Xu, Hua Zheng, Gang Xu & Jinfeng Ma (2026), [DIMNet-CPC v3](https://doi.org/10.6084/m9.figshare.33154163.v3), Figshare，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。底图由 [Natural Earth](https://www.naturalearthdata.com/) 公有领域矢量裁剪生成。详见[来源和许可边界](docs/SOURCES.md)。
