# 苏沪跨市出行的年度趋势与预测

[进入年度趋势](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=outlook&area=delta&target=2027) · [上海与苏州](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=outlook&area=delta&target=2027&lens=pair&origin=13&dest=4&flow=both) · [English](#english) · [复算代码](../research/outlook.py)

**10 月经常偏高，年度涨跌仍难判断。** 在 2021–2025 年的苏沪 14 市网络中，10 月连续五年高于各自的年日均，7 月连续五年低于年日均。同期只有两年在 10 月达到全年最高值。把过去当作未知年份重新预测，趋势延续方案仅判对 1 次同比方向，共有 3 次可比检验。

[![苏沪 14 市等月日均，2021–2025 年为历史估算，2026 和 2027 年为趋势延续情景，右侧为三个目标年的回测](outlook.svg)](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=outlook&area=delta&target=2027)

## 如何读 2027 年的数字

2026 年 12 月整理。**最后一个有同口径跨市出行量的年份是 2025 年**。2026 年和 2027 年均由截至 2025 年的资料推算。所有数值都表示跨市出行人次，不能解读为独立人数、人口净迁移或常住人口增减。

下表单位为万人次／日。先求每月的日均，再对 12 个月等权平均。变化率用未四舍五入的数值计算。默认展示趋势逐步减弱的情景，保留水平不变的参照。

| 分析范围 | 2025 估算 | 2026 推算 | 2027 推算 | 2027 相对 2026 推算 | 两年间隔月度 WAPE |
| --- | ---: | ---: | ---: | ---: | ---: |
| [苏沪 14 市](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=outlook&area=delta&target=2027) | 797.12 | 834.46 | 853.88 | +2.33% | 14.51% |
| [仅江苏 13 市](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=outlook&area=province&target=2027) | 569.45 | 597.67 | 612.35 | +2.46% | 13.54% |
| [仅沪苏之间](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=outlook&area=cross&target=2027) | 227.77 | 237.07 | 241.88 | +2.03% | 21.41% |
| [上海与苏州双向，使用 14 市完整日](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=outlook&area=delta&target=2027&lens=pair&origin=13&dest=4&flow=both) | 123.08 | 129.71 | 133.15 | +2.66% | 19.56% |

- **增长来自外推假设。** 默认方案得到 2027 年比 2025 年高 7.12%，比 2026 年推算值高 2.33%。如果保持 2025 年水平，2027 年仍为 [797.12 万人次／日](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=outlook&area=delta&target=2027&fit=calendar)。采用最后半年的季节调整水平为 796.56 万人次／日。
- **高峰取决于研究范围。** 默认方案下全网 2027 年 10 月日均 957.18 万人次，5 月 904.00 万人次，3 月 792.36 万人次。上海与苏州双向推算最高月为 11 月。精确月份和排名在过去并不稳定。
- **各范围有不同的完整日。** 单城流出只加总选定网络内的目的地。例如上海流出仅指前往江苏 13 市。江苏省内与仅沪苏两个独立面板不能直接相加。要做可加总的分解，应固定在同一网络内聚合。
- **颜色和阴影的含义。** 月历图只比较同一年内各月相对年日均的高低。折线图阴影是五种方法给出的逐月最小值和最大值，未估计覆盖概率。它无法囊括所有下降或冲击情景。

## 已经看到的变化

| 年份 | 苏沪 14 市完整日 | 等月日均（万人次） | 全年最高月 | 10 月相对当年 | 7 月相对当年 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 2020 | 220 | 缺 5 个月 | — | — | — |
| 2021 | 360 | 601.11 | 10 月 | +23.71% | −9.53% |
| 2022 | 363 | 573.44 | 11 月 | +39.04% | −5.75% |
| 2023 | 364 | 749.70 | 4 月 | +3.88% | −4.71% |
| 2024 | 364 | 740.03 | 5 月 | +8.40% | −5.06% |
| 2025 | 356 | 797.12 | 10 月 | +13.09% | −5.41% |

2022 年低于 2021 年，2023 年回升 30.74%，2024 年回落 1.29%，2025 年增加 7.71%。2025 年有 10 个月高于上年同月，只有 2 月和 4 月低于上年。2023–2025 年这段相对较近的时期，10 月仍高于年日均，7 月仍低于年日均。只有五个可用年份，不能由此推断节假日的因果效应。

### 哪些记录进入了模型

跨市人次来自 Xu、Zheng、Xu 和 Ma 的 [DIMNet-CPC v3](https://doi.org/10.6084/m9.figshare.33154163.v3) 及[数据论文](https://www.nature.com/articles/s41597-026-08296-8)。历史量已经经过上游事后全国校准。项目对许可范围内的估算重新筛选、按月汇总并独立推算，保留 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 来源说明。无法由现有对照得到统一的江苏或上海漏计系数。[缺失与倍率核查](SHANGHAI.md)

1. 每日剔除市内流动。分别要求 182、156、26 个单向记录全部可用。六年共 2,192 个自然日，三个网络分别有 2,027、2,029、2,030 个完整日。[逐日清单](network-coverage.csv)
2. 每月完整日覆盖至少 80% 才计算。未达门槛保留空值和天数。2020 年 5–9 月均未达标，2020 年其他月份只做描述。2021–2025 年每个网络均有 60 个合格月份。完整日也可能有抽样和校准偏差。
3. 每方向每月日均为完整日人次之和除以完整日数。年日均为 12 个日均的简单平均，避免月份缺失日数不同造成隐含权重变化。按全年完整日直接平均的结果另列为 `raw_mean_daily`。例如 2025 年全网这个数为 797.36 万，等月平均为 797.12 万。两者都不代表补齐全年缺失日。
4. 训练和推算按方向独立进行，再汇总至城市、双城或全网。选择“上海与苏州”时，若研究范围设为 14 市，就沿用 14 市的完整日期。切换到“仅沪苏之间”，可用日期增加，结果也会略变。

## 预测如何产生

先学**年内分布**，再给出**年度水平假设**。对每个方向，用各训练年的日人次除以该方向当年等月日均。对归一后的日值做带权岭回归，最近训练年每日权重为 1，向前每年减半。最小化加权残差平方和加上 10 倍非截距系数平方和。各方向共享设计矩阵，各有独立系数。

特征包括月份、星期、调休补班、放假、假期首尾、假期中的周末、假期前后相邻日以及七类节日。合并假期归入国庆类。按目标年完整日历计算每月拟合均值，将负月均截为 0，再把 12 个月的均值归一为 1。以各年当期公布的节假日安排为准，未引入未来实际天气、经济数据或目标年客流。[2023–2025 日历](../research/holidays.json) · [补充年份日历](../research/outlook-holidays.json) · [2027 年通知](https://gaj.wuhan.gov.cn/jmzx/gwyxx/202611/t20261106_2875651.html)

| 方案 | 年度水平与季节分配 | 相隔 1 年，48 个月 | 相隔 2 年，36 个月 |
| --- | --- | ---: | ---: |
| 全年均值 `flat` | 最近一年等月日均，每月相同 | 15.45% | 16.02% |
| 沿用同月 `repeat` | 逐月沿用最近一年的日均 | 16.51% | 17.69% |
| 水平不变 `calendar` | 最近一年的等月日均 × 目标年季节曲线 | 16.38% | 16.36% |
| 下半年水平 `recent` | 最近 7–12 月日均的平均值，除以对应年份拟合季节系数的半年均值，再乘目标年曲线 | 15.72% | 16.72% |
| 趋势延续 `damped` | 最近一年等月日均 × 逐步减弱的增长因子 × 目标年曲线 | 15.53% | 14.51% |

令每个方向最近两年 7–12 月的同月日均之比取自然对数，再取六个月的中位数为 g。仅使用分子、分母都大于 0 的月份。有效月份不足四个或只有一年时，令 g 为 0。第一年增长因子为 exp(0.5g)，第二年相对截止年的累计因子为 exp(0.75g)。这个衰减设定是分析假设。它与缺失修正、上游人次标定无关。

### 用过去检验未来

模拟每年 12 月已知道下一年的放假安排，但可用出行数据落后目标年一或两个自然年。间隔两年不代表提前两年就知道目标年假期。每次都从 2021 年开始拟合，只使用截止年及以前的出行数据。程序另行移除截止年后的所有出行记录再拟合。基础数据存在事后全国校准，故这属于回顾性内部检验。

下表为趋势延续方案在 14 市网络的三次两年间隔检验。同比的分子和分母都用同一截止年作出的推算。例如最后一行只用截至 2023 年的出行量推算 2024 和 2025 年，再与两年的历史估算同比比较。

| 出行数据截至 | 目标年 | 逐月 WAPE | 历史最高月 → 推算 | 历史估算同比 | 推算同比 | 方向 |
| --- | --- | ---: | --- | ---: | ---: | --- |
| 2021 | 2023 | 19.82% | 4 月 → 10 月 | +30.74% | 0.00% | 未中 |
| 2022 | 2024 | 17.62% | 5 月 → 10 月 | −1.29% | +3.93% | 未中 |
| 2023 | 2025 | 6.63% | 10 月 → 10 月 | +7.71% | +1.35% | 命中 |

- 月度 WAPE 为所有测试月日均绝对误差之和除以相应历史月日均之和。各轮合并后计算，低值更好。它不会直接给出预测区间或涨跌概率。年度偏差的分母为目标年历史估算水平。
- 同比绝对值小于 0.01% 按持平处理。第一轮只有一个训练年，只能推算持平。三次增速的平均绝对误差为 **14.11 个百分点**。最高月与同比方向各命中一次。并列最高时不计分。36 个测试月来自 3 个目标年，不能视为 36 次独立的年度判断。
- 表中五种方案的比较是探索性的。两年间隔时全网的趋势延续误差最低，但最近一次预测 2025 年，全年均值法为 6.43%，优于趋势延续的 6.63%。仅看沪苏交通，三次合并的下半年水平法为 19.73%，也优于趋势延续的 21.41%。不据此宣称有普遍最优模型。
- [敏感性检查](outlook-sensitivity.csv)中，删去放假方案特征后全网两年间隔 WAPE 为 14.62%。剔除 2025 年 2 月 6 日、4 月 3 日、5 月 22 日这三个全国预警日后为 14.42%，2027 情景日均变为 854.27 万。把正则强度从 10 改为 100，历史误差降至 12.34%，10 月日均变为 912.34 万。未按这组测试结果重新挑选参数。不同设定会影响估计，仍需新的年份验证。

## 更长的时间线只作铁路参照

现有跨市数据从 2020 年开始。为观察更早的变化，另列 **2015–2025 年铁路统计与 2026 年部分月份**。江苏铁路客运量和上海铁路旅客发送量在这段年度序列中均于 2022 年最低，2023 年都已超过各自的 2019 年水平。铁路包含去往区域外的行程，各地统计范围也不同。铁路序列单列，未接入跨市模型，未用来修正总人次。

| 资料 | 本版用法 |
| --- | --- |
| [江苏统计年鉴](https://tj.jiangsu.gov.cn/2024/nj13/nj1301.htm)与逐年统计公报 | 江苏 2015–2025 年铁路客运量，2018 年取年鉴，其余取各年公报。[2025 年公报](https://tj.jiangsu.gov.cn/art/2026/3/19/art_85764_11744302.html)为 32,706.8 万人次。 |
| [上海统计年鉴表 15.3](https://tjj.sh.gov.cn/tjnj/2025tjnj/C15/C1503B.htm)与[统计月报](rail-history.csv) | 上海 2015–2024 年用年鉴，2025 年加总 12 份月报得 14,568.74 万人次，可能与后续年鉴修订有差别。 |
| [江苏 2026 年前三季度](https://www.jiangsu.gov.cn/art/2026/11/2/art_60095_11852998.html) | 发布值约 2.54 亿人次，同比 +2.52%，增速直接取自通报。 |
| 上海 2026 年 [1–5 月、7–11 月](rail-history.csv) | 与 2025 年同样 10 个月对比，12,590.34 万对 12,361.57 万，变化 +1.85%。[6 月统计表](https://tjj.sh.gov.cn/ydsj37/20260716/b23965e2fd3642ab871decc08487b96a.html)中的铁路值未能核实，截至整理时 12 月未结束。两年均剔除这两个月。[11 月发布页](https://tjj.sh.gov.cn/sjxx/20261218/fc3fd3ce3c41446cb705b219b1f94db3.html) |

两地部分年份的窗口不同，不能将增幅直接排序。每条铁路统计的原始网址均随 [CSV](rail-history.csv) 和网页导出提供。

## 复算与下载

| 文件 | 如何查看 |
| --- | --- |
| [汇总和各月历史](outlook-history.csv) | 完整日数、合格月份数、按日平均、等月平均、每月日均 |
| [2026 和 2027 情景](outlook-projections.csv) | 按范围、方案及年份分列两种变化率和十二个月的日均 |
| [逐年回测](outlook-backtests.csv) · [合并误差](outlook-scores.csv) | 检查区间、真实历史估算与推算日均、峰值月份、年度偏差及月度 WAPE |
| [同比方向](outlook-changes.csv) · [敏感性](outlook-sensitivity.csv) | 同一训练截止年的两年比较、不同输入和参数的结果 |
| [铁路来源](rail-history.csv) | 单位为万人次，逐条给出时间、指标、口径与原始链接 |

出行 CSV 的单位均为人次／日。比例为小数，字段名含 `pp` 的值为百分点。取 `network=delta`、`series=all` 查看 14 市全网，`province` 和 `cross` 分别代表江苏省内、仅沪苏之间。表中另含各市流出及示例双城。完整的逐方向结果保存在 [web/data](../web/data/) 下三个 `outlook*.json` 文件。可以在网页中任选方向导出，历史估算与模型情景分列。回测导出按月份分行，年度指标在同一年内重复，勿相加。

使用 Python 3.10 以上、[NumPy](../research/requirements.txt) 和 Node.js 18.17 以上。下列检查可离线运行。生成器默认只读校验文件，需要重建时给 `research/outlook.py` 和 `tools/outlook-card.py` 加上 `--write`。

```sh
python -m pip install -r research/requirements.txt
python research/outlook.py
python tests/outlook.py
node tests/outlook.cjs
python tools/outlook-card.py
node tools/offline.cjs outlook-offline.html https://jiangsu-flow-atlas.russetshore512.chatgpt.site/ --outlook
node tests/offline.cjs outlook-offline.html --outlook
```

[Python 检查](../tests/outlook.py)使用增广最小二乘独立求解，另用逐方向中位数复算水平。浏览器数据按每方向每日 0.001 人次存储，单项舍入误差最多约 0.0005。该精度只为一致加总。[JavaScript 检查](../tests/outlook.cjs)由日表重建三套月份，核对每条方向、基准、回测、并列最高月、分享地址及三类导出。与只预测次日流出的[另一项回测](METHODS.md)分开评价。

## English

[Interactive outlook](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=outlook&area=delta&target=2027&lang=en) · [Shanghai–Suzhou](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=outlook&area=delta&target=2027&lens=pair&origin=13&dest=4&flow=both&lang=en)

**What repeats?** Across 14 cities, October was above its own annual daily mean in all five usable years (2021–25). July was below it in all five. Only two Octobers were annual peaks. Ten months in 2025 exceeded their 2024 counterparts.

**What is projected?** The last comparable [DIMNet-CPC v3](https://doi.org/10.6084/m9.figshare.33154163.v3) estimates are for 2025. Both 2026 and 2027 are conditional scenarios. The daily mean, giving each month the same weight, moves from 7.971 million trips in 2025 to 8.345 million in 2026 and 8.539 million in 2027 under the damped trend. The 2.33% increase compares two projections. A constant-level scenario stays at 7.971 million. These are trips within the network, including repeated journeys. No inference about unique people or residential migration follows.

**Design.** Require all directed edges in the selected network to be available each day. The 14-city network, Jiangsu-only network and Shanghai links require 182, 156 and 26 edges, respectively. Changing the network can change eligible dates even for a single route. Withhold months below 80% coverage. Five months in 2020 fail, so training starts in 2021. Normalize daily volumes by their own annual equal-month mean. Fit a ridge regression per direction with calendar, weekday, holiday and shifted workday effects. The intercept is unpenalized, the penalty is 10 and daily weights halve per year of age. Average fitted values by month, truncate negative monthly means at zero and normalize the 12-month shape to mean one. Sum directions only after prediction.

**Level assumption.** For each direction, take the median g of the latest six July–December matched log changes, using zero when fewer than four pairs are valid. Multiply the last level by exp(0.5g) and exp(0.75g) for years one and two. The calendar model allocates the monthly profile. Growth comes from this separate assumption. The five-method envelope has no guaranteed probability coverage.

**Historical checks.** Simulate a December issue with the next calendar available and travel data ending one or two calendar years before the target. A two-year data gap is compatible with a one-year planning horizon. For 2023, 2024 and 2025, the damped scenario’s pooled monthly WAPE was 14.51%, versus 16.02% for the flat mean and 17.69% for repeating the last available monthly profile. For Shanghai links alone the recent-level scenario performed better than the damped one (19.73% versus 21.41%). Results vary by area and year. At a common travel cutoff, only one of three annual directions matched. Mean absolute growth error was 14.11 percentage points. Only one of three peak months matched. The source uses retrospective national calibration, so all tests measure discrepancies against estimates.

**Longer context.** The separate [rail series](rail-history.csv) covers 2015–25 and partial 2026 releases. Shanghai’s matched comparison excludes June and December from both years. Jiangsu’s partial figure covers January–September. Neither series is an input or correction factor. The reproduction commands above verify all three networks with no new trip downloads. [Source notes](SOURCES.md#english) · [Forecast tables](outlook-projections.csv) · [Annual checks](outlook-backtests.csv) · [Growth checks](outlook-changes.csv).
