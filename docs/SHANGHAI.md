# 上海加入图谱后，哪些结论改变了？

[打开上海地图](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/) · [上海与苏州的八天](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=pair&net=delta&a=13&b=4&from=20251001&to=20251008) · [沪苏 13 条双向通道](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=local&net=delta&series=shanghai) · [作品单页](shanghai.pdf) · [English](#english)

**范围改变，分母也会变。** 上海按一个直辖市统计。原来的江苏省内分析仍有 13 市、78 对城市。选苏沪 14 市后，增加 13 对城市，分析范围共 91 对。两种范围都不含同城出行。上海的区县没有拆成独立节点。

## 哪些方向有记录？

全部数据来自 [Xu、Zheng、Xu 与 Ma 的 DIMNet-CPC v3](https://doi.org/10.6084/m9.figshare.33154163.v3)。以下按 2020 年 1 月 1 日至 2025 年 12 月 31 日统计。每个方向每天最多一条。完整日要求该范围的每个方向都有值。整日缺失和部分方向缺失分别统计。

| 年份 | 有记录日 | 江苏完整日 | 沪苏 26 方向完整日 | 苏沪 182 方向完整日 | 沪苏间记录 | 苏沪 14 市记录 | 有记录日缺格数 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2020 | 221 | 221 | 220 | 220 | 5,733 | 40,209 | 13 |
| 2021 | 361 | 360 | 361 | 360 | 9,386 | 65,677 | 25 |
| 2022 | 365 | 363 | 364 | 363 | 9,489 | 66,415 | 15 |
| 2023 | 365 | 364 | 364 | 364 | 9,489 | 66,417 | 13 |
| 2024 | 366 | 365 | 364 | 364 | 9,502 | 66,586 | 26 |
| 2025 | 365 | 356 | 357 | 356 | 9,460 | 66,186 | 244 |
| 合计 | **2,043** | **2,029** | **2,030** | **2,027** | **53,059** | **371,490** | **336** |

- [2,192 天逐日核查表](network-coverage.csv)保留 149 个整日无记录日期，整日缺失时方向计数留空。其余日期共缺 336 格，其中[江苏省内 277 格](missing-directions.csv)，[沪苏之间 59 格](shanghai-missing.csv)。
- [网页导出表](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=about&net=delta)中，`status`、`shanghai_jiangsu_status`、`js_sh_status` 分别表示江苏省内 156 个方向、沪苏之间 26 个方向、苏沪全网 182 个方向的覆盖状态。可用 `complete`、`partial`、`absent` 筛选完整日、部分缺失日、整日缺失日。整日无记录时，理论方向数保留，实际记录数和异常标记留空。
- [2020 年 3 月 6 日](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=map&net=delta&city=13&dir=out&scope=delta&day=20200306)和[2024 年 5 月 27 日](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=map&net=delta&city=13&dir=out&scope=delta&day=20240527)，上海去江苏的 13 个方向全部缺失，江苏去上海的 13 个方向都有记录。江苏内部仍然完整。不能把缺失一侧填成零，也不能用另一侧替代。
- 地图显示已披露值，可浏览缺口。双城排名、城市年度日均和模型分别使用所选网络完整日。沪苏年度通道表只要求 26 个跨界方向完整。
- 上游只披露进入迁入或迁出前 100 榜单的线路。平台用户构成、榜单截断和模型标定都会影响结果。即使全部 182 个方向都有记录，也无法证明覆盖了全部人群和出行。

## 如何排除重复？

[合并长表](https://ndownloader.figshare.com/files/67241432)有 102,212,973 行。[地区名录](https://ndownloader.figshare.com/files/67241324)有 366 个单位。独立筛出以“上海市”为一端的 1,448,764 行，逐行按另一端归类。

| 另一端 | 行数 | 用途 |
| --- | ---: | --- |
| 江苏 13 市 | 53,059 | 省内矩阵扩展为 14 市矩阵。原江苏跨省文件已收录 |
| 其他名录地区 | 1,350,912 | 上海为中心时，按需加载跨区域查询 |
| 上海市 | 4 | 同城排除 |
| 名录以外 | 44,789 | 按日及方向另存行数与总量，共 23,949,571 估算人次 |

原有 10,081,559 条名录内涉苏跨城记录包含全部沪苏记录。因此并集为 **10,081,559 + 1,350,912 = 11,432,471**。地图里的“名录合计”对同一线路只计一次。北京和上海的旧分享链接继续使用原名录编号。

六个年度 ZIP 的 2,043 个工作簿都与长表核过。对名录内每一行比较日期、出发地、目的地和整数人次，保留重复次数，所有名录内结果一致。日表共 100,986,500 行，少于长表的 1,226,473 行均在名录外。两种格式都包含 2,525 条名录外胡杨河市相关记录。见[全国文件核查](COVERAGE.md#两种文件是否一致)。

| 年 | 原涉苏记录 | 其中沪苏间 | 另增上海与其他地区 |
| --- | ---: | ---: | ---: |
| 2020 | 1,082,036 | 5,733 | 145,341 |
| 2021 | 1,805,575 | 9,386 | 242,338 |
| 2022 | 1,759,964 | 9,489 | 215,992 |
| 2023 | 1,826,562 | 9,489 | 249,226 |
| 2024 | 1,816,677 | 9,502 | 250,011 |
| 2025 | 1,790,745 | 9,460 | 248,004 |

## 方向反转对全国倍率敏感吗？

[2025 年 10 月 1–8 日](shanghai-holiday.csv)，上海去苏州 5,269,670 估算人次，反向 4,858,339 人次。双向合计 10,128,009，占 14 市 99,055,511 估算人次的 **10.22%**。前五天上海出发较多，后三天苏州出发较多。10 月 6 日上海出发仅占 49.45%，当日两向只差 14,908 人次。没有独立路线真值，无法判断这个小差距能否超过测量误差。

每天分别计算 91 对城市的双向总量。上海与苏州连续八天严格高于第二名。若当天全部方向都乘以同一个正数，日内两向大小关系和当日排名不变。八天每天都领先，因此任取这八个正权重，加权累计仍领先。**累计人次、跨日占比和两向累计差额可能改变。** 这项检查也没有排除方向特有的偏差。

## 铁路数据能提供修正系数吗？

[2024 年沪苏铁路日均到发量](https://export.shobserver.com/baijiahao/html/890550.html)约为 28.0 万人次。图谱按 26 个方向均有记录的 364 天计算，排除 5 月 27 日、29 日，双向合计 778,651,268 估算人次，日均 **213.92 万**。[13 市分项](shanghai-2024.csv)中，苏州占 52.70%。

铁路报告涵盖全年的单一方式。图谱是完整日的全方式估算，时间、方式和计数口径不同。不能用两者相除推算铁路分担率、平台漏报率或统一修正系数。[上游的 55 个外部对照](https://ndownloader.figshare.com/files/68107297)均未覆盖江苏或上海。本项目保留全国校准后的原值。未来可用[独立全方式核验工具](LOCAL-OD.md)逐方向检验。

## 两个模型是否共用分母？

[苏沪回测](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=forecast&net=delta)用 14 个城市各自前往其他 13 市的估算人次作为目标。每个江苏城市在原目标上增加其前往上海的估算人次，上海则加总前往江苏的 13 个方向。模型按城市单独拟合。任一方向不可用时，该日不能作为目标或滞后输入。

| 步骤 | 江苏 13 市 | 苏沪 14 市 |
| --- | ---: | ---: |
| 2023 训练日 | 357 | 357 |
| 2024 选参日 | 358 | 352 |
| 2023–2024 合并重拟合 | 715 | 709 |
| 基础 / 节假日模型惩罚参数 | 1 / 1 | 1 / 10 |
| 2025 可评估日 | 300 | 300 |
| 2025 城市日 | 3,900 | 4,200 |
| 基础岭回归 WAPE | 7.86% | 7.51% |
| 节假日岭回归 WAPE | 6.91% | 6.58% |

固定参数后逐日预测。参考值为事后校准的估算人次。绝对误差先逐城市日计算后加总，再除以参考人次总和。两个范围的目标和样本不同，不能用表内跨列差衡量加入上海的收益。

[仅上海](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=forecast&net=delta&forecastCity=13)的节假日岭回归 WAPE 为 6.39%，MAE 约为 72,538 人次。苏沪全部样本中，节假日版在 169 天的绝对误差总和更小。去掉目标或滞后涉及全国异常提示的日期，剩 285 天，基础模型和节假日模型 WAPE 分别为 6.94% 和 6.19%。只做事后筛查，不重拟合。节假日模型和国庆案例都属于探索性分析。

## 上海年度指标

[人口、GDP 和里程的逐年记录](../web/data/municipality.json)附有年份与官方链接。上海按直辖市整体统计，江苏城市按地级市统计。人口和 GDP 修订时间可能不同。上海统计年鉴中的跨省市公路旅客发送量单列，未代替江苏公路客运量。无法核实的 2025 年交通指标留空。详见[来源说明](SOURCES.md)。

## 怎样复核？

前两条命令只用 Node.js 和已提交数据。回测另需 NumPy。原始文件检查需要[重建依赖与输入文件](METHODS.md)。

```sh
node tests/shanghai.cjs
node research/shanghai-tables.cjs --check
python research/delta_model.py
python research/shanghai.py ../atlas-sources
python research/check_display.py ../atlas-sources --include-shanghai
python research/full_check.py ../atlas-sources --workers 4
```

- [提取脚本](../research/shanghai.py)从长表重建上海切片，逐字节比对解压后的名录数据。只有指定 `--write` 才更新文件。
- [网页共用逻辑测试](../tests/shanghai.cjs)逐项比对旧版跨省文件与新增 26 个方向，核对 2,043 × 14 × 2 = 57,204 组城市、日期和方向组合、91 对城市、4,200 个回测值及旧版链接编号。
- [与原始长表独立比对](../research/check_display.py)覆盖包括缺失日在内的 2,192 个自然日，逐个检查 61,376 次名录查询、22,463,616 个数据格。11,432,471 条不同的跨市记录及所有未知位置均一致。这里统计地图数据查询结果，浏览器排版另行测试。
- [表格脚本](../research/shanghai-tables.cjs)直接读取两份数据，独立于网页排名逻辑重算 8 天结果。去掉 `--check` 可重新生成四张表。
- [独立回测脚本](../research/delta_model.py)先复现旧版结果，再重建扩展模型，核对最小二乘解与未来数据扰动测试。

## English

[Map](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=map&lang=en&net=delta&scope=delta&city=13) · [One-page portfolio](shanghai.en.pdf) · [Daily comparison](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=pair&net=delta&a=13&b=4&from=20251001&to=20251008&lang=en) · [Rail context](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=local&net=delta&series=shanghai&lang=en)

Shanghai is a single municipal node. The atlas can switch between 78 Jiangsu pairs and 91 pairs including Shanghai. Of 2,192 dates, 2,027 have all 182 directions, 16 are partial and 149 are absent. On 6 March 2020 and 27 May 2024, all 13 Shanghai departures are missing despite complete coverage within Jiangsu. Missing values remain unknown.

In the [daily coverage export](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=about&net=delta&lang=en), filter `status` for Jiangsu (156 directions), `shanghai_jiangsu_status` for Shanghai–Jiangsu (26) or `js_sh_status` for all 14 cities (182). On dates marked `absent`, the possible counts remain visible while recorded counts and review flags are blank.

The original Jiangsu subset includes all 53,059 links with Shanghai. Adding 1,350,912 links between Shanghai and other listed areas gives 11,432,471 unique intercity records. Every listed row matches across the two source formats. An independent check of 61,376 map queries found no differences in values or gaps across 22,463,616 cells. The release covers observed top-list links and cannot establish complete population coverage.

Shanghai and Suzhou led the network on every day from 1 to 8 October 2025. The larger flow switched to Shanghai-bound on October 6. Positive multipliers shared by every direction on each date cannot reverse these daily comparisons. Direction-specific bias remains possible. Rail-only totals cannot calibrate the all-mode estimates.

The separately fitted holiday model has 6.58% WAPE over 4,200 city-days, including 6.39% for Shanghai alone. These are exploratory errors against retrospective estimates. Models in the two networks have different targets. The commands above reproduce the checks.
