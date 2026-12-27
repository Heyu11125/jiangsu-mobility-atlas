# 江苏人口流动图谱 · Jiangsu Mobility Atlas

[在线探索](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/)　·　[English](README.en.md)　·　[作品单页 PDF](docs/portfolio.pdf)　·　[本地客流核验](docs/REGIONAL.md)　·　[数据完整性核查](docs/COVERAGE.md)　·　[方法与复现](docs/METHODS.md)　·　[引用和来源](docs/SOURCES.md)

[![2025 年 10 月 1 日，南京流向江苏省内其他 12 市的估算人次与全年趋势](web/cover.png)](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/)

春节前后，苏州与盐城之间的**主要出行方向发生了多大变化**？从江苏 13 座城市的逐日流向出发，比较 78 对城市，查看哪些日期和线路有记录，再检验节假日信息能否改善次日流量估计。

本项目以 2020–2025 年 [DIMNet-CPC v3](https://doi.org/10.6084/m9.figshare.33154163.v3) 为基础。每条线表示一天内一个方向的**估算人次**。同一个人可以多次出行。图谱无法识别个人轨迹、出行目的或定居迁移。

## 从三个问题开始

| 点击案例进入对应视图 | 数据能回答什么 |
| --- | --- |
| [春节前后，苏州和盐城之间往哪走？](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=pair&a=4&b=8&from=20250125&to=20250203) | 2025 年 1 月 25–27 日，苏州至盐城占双向合计的 **91.1%**。2 月 1–3 日降至 **13.5%**。两个窗口均为周六至周一，假期和调休安排不同。 |
| [南京和扬州的周末有多忙？](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=pair&a=0&b=9&from=20250301&to=20250331) | 2025 年 3 月，周六与周日的双向日均人次比周一至周五高 **43.1%**。 |
| [当月哪对城市往来最多？](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=pair&a=1&b=4&from=20250301&to=20250331) | 无锡与苏州双向合计 **1,694.71 万人次**，在 78 对城市中排名第一。 |

[每日地图](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/)支持切换中心城市、流向和范围，点选线路、移动时间轴、复制当前视图、导出 CSV。另可[比较城市指标](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=cities&city=0&year=2024&metric=population)或[检查逐日预测误差](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=forecast)。提供中文与英文界面。

## 这些数据有多完整？

- 2,192 个自然日中，**2,029 天**有省内全部 156 个方向的估计，14 天部分缺失，149 天整日缺失。[2025 年 5 月 22 日](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=map&city=0&dir=out&scope=province&day=20250522)只有 28 个方向。未披露的线路保留为未知。
- 从 102,212,973 行源文件筛出 10,081,559 条名录内涉苏跨城记录，包含 318,431 条省内记录与 9,763,128 条跨省记录。六个年度压缩包的 **2,043 张日表**已逐行核对，名录内数值全部一致。另有 113,269 条涉苏名录外记录单列，8 条同城记录排除。
- 上游使用**逐日全国换算系数**。原作者的 55 条外部验证没有覆盖江苏。该项目没有为江苏另加未经验证的系数。打开地图的「查覆盖」可查看当日情况，也可[下载逐日核查表](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=about)。

[两页核查摘要 PDF](docs/coverage.pdf)解释了数据缺口与校准。另用[每天的占比和排名](docs/COVERAGE.md#换算系数会改变首页结论吗)复核了三个案例。即使每天改变全国共同倍率，苏盐主方向翻转和无锡与苏州三月居首的判断仍然成立。

## 铁路客流能核验图谱吗？

[打开本地核验](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=local&series=suzhou&sample=all)　·　[两页研究简报](docs/regional.pdf)　·　[逐条数据](docs/rail-check.csv)　·　[计算与来源](docs/REGIONAL.md)

2025 年国庆中秋，苏州铁路发送占到发量 **50.98%**，图谱中出发占双向估算的 **49.73%**。两者仅差 1.25 个百分点，主方向却相反。接近平衡时，报告占比比只写流入或流出更有用。

项目用 14 条地方铁路通报做了一次外部对照。用 2023–2024 年假期拟合比例，再把 2025 年同期的图谱出行量换算成铁路客流，与实际通报比较。

| 2025 年检验 | 假期数 | 图谱换算误差 | 训练期日均法 | 上年同节日均法 |
| --- | ---: | ---: | ---: | ---: |
| 苏州到发 | 3 | 12.67% | 22.25% | 春节缺少可比值 |
| 苏州到发，有上年对照 | 2 | 3.18% | 10.47% | 4.76% |
| [全省发送](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=local&series=jiangsu&sample=matched) | 2 | 17.36% | 22.77% | 9.37% |

表中为 WAPE，越低越好。全省的清明、五一都以上年同节法更准。铁路统计与跨市全方式出行有口径差异，这些误差不能代表地图真实精度，也无法推算全省漏报比例。[同口径核验工具](docs/LOCAL-OD.md)可用于将来取得的独立逐日客流。

## 次日回测

按城市分别预测流向省内其余 12 市的估算人次。用 2023 年数据训练，2024 年选惩罚系数，合并两年重新拟合后，在 2025 年的 300 个合格日期、3,900 个城市日上比较。

| 模型 | 前一日 | 上周同日 | 四周同日中位数 | 基础岭回归 | 节假日岭回归 |
| --- | ---: | ---: | ---: | ---: | ---: |
| WAPE | 11.43% | 18.93% | 13.56% | 7.86% | **6.91%** |

节假日版本在检查原回测后设计，结果属于探索性比较。参考值本身是事后校准的估算，误差只描述模型与这些估算之间的差异。[查看实验设计与敏感性检查](docs/METHODS.md)

## 本地运行

```sh
git clone https://github.com/Heyu11125/jiangsu-mobility-atlas.git
cd jiangsu-mobility-atlas
python -m http.server 8000 --bind 127.0.0.1 --directory web
```

在现代浏览器打开 [本地页面](http://127.0.0.1:8000/)。静态站点无需密钥、数据库或前端构建。跨省数据按需解压，需要浏览器支持 `DecompressionStream`。

使用 Node.js 18.17 或更新版本检查已提交的数据、重算三个案例并生成可直接双击打开的单文件离线版。

```sh
node tests/atlas.cjs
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
