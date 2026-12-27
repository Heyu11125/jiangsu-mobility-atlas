# 江苏本地客流核验

本文分析苏州全市和江苏全省的假期铁路通报。上海与江苏之间的全年铁路到发另见[上海说明](SHANGHAI.md)和[沪苏往来页](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=local&net=delta&series=shanghai)，不并入下列训练或检验样本。

[苏州到发](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=local&series=suzhou&sample=all) · [全省发送](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=local&series=jiangsu&sample=matched) · [两页摘要](regional.pdf) · [14 条明细 CSV](rail-check.csv) · [逐条来源和排除理由](../research/regional-sources.json) · [English](#english)

**目前不能估计江苏全部跨城出行漏了多少。** 公开的铁路到发数据让我们有机会检验图谱与假期铁路客流的关系。铁路不覆盖自驾，同市跨站、换乘还可能产生铁路记录。下文的换算比只用来估计特定范围的铁路量级。原图继续显示 [DIMNet-CPC v3](https://doi.org/10.6084/m9.figshare.33154163.v3) 已发布的估算值。

## 一个容易误判的例子

2025 年国庆中秋，[苏州市交通运输局网站](https://jtj.suzhou.gov.cn/szjt/xwfbmtjj/202510/cfc4327e70b24d18b8dc233afb4acdfc.shtml)列出全市铁路发送 214.60 万、到达 206.33 万，发送占双向的 **50.98%**。同期图谱中苏州出发占 **49.73%**。只差 1.25 个百分点，主方向却相反。方式构成、空间范围和采集差异都可能造成这种现象，不能据此判断哪条跨城线路少计了多少。

分列发送和到达的 5 个假期中，有 3 个假期两种数据的主方向一致。这个事后检查按每个来源自己的发送除以发送与到达之和计算。方向接近平衡时，建议报告占比并注明范围。

## 研究设计

- **窗口。** 以[国务院办公厅放假安排](../research/holidays.json)为准。2023–2025 年春节、清明、五一、端午、中秋和国庆中至少连续 3 天的假期共 15 段、79 天。合并假期合算。剔除跨年元旦、2023 年单日清明、40 天春运和延长运输期。
- **口径。** 苏州取本市与其他 365 个名录地区之间已披露的进出双向之和，参照全市铁路客运总量。江苏取 13 市出发、前往名录内异地的已披露量，每条省内有向记录计一次，参照全省铁路发送量。同市记录排除。两组的范围有重叠，分别评分。
- **筛选。** 每组逐个核查 15 个窗口，收录苏州 8 条、江苏 6 条，另有 16 个地区与假期组合未纳入。未核到合口径报告不表示零客流。结果取决于可检索网页的可用性。部分报道只给全市铁路总量，作为到发总量处理，详见下表。检索到的转载与政府网站载文分别标注。源表中的 `w`、`out` 和 `arr` 单位是万人次，导出的 CSV 单位是人次。
- **覆盖。** 79 天每天都有省内 156 个方向，未触发已定义的全国警示及极端值提示。以原始长表独立核对 378,022 条涉苏异地记录，包含名录外记录。主结果仅加总有值线路，缺失不作零值处理，已披露的零照常保留。省外有值方向数衡量表格覆盖，无法直接换算成人群覆盖。
- **时间划分。** 2023–2024 年拟合，2025 年留出。两组分别要求至少 3 个训练假期和 2 个检验假期。选题与搜索时已见到部分通报，比较方案在首次拟合前写下，未做正式预注册。全省发送为补充分析，口径替换、固定线路和方向比较是探索性检查。输入包含检验假期当期的图谱估算，不能称为提前预测。
- **基准。** 训练期日均为训练铁路总量除以训练天数，再乘检验假期天数。上年同节法取上年同节日均，按当年假期天数换算。合并放假匹配上年国庆。只在三种方法都有值的假期比较三者，缺失的春节对照不拿其他年份代替。

## 计算与结果

训练铁路总量除以同期图谱总量得到比例 k。把检验期图谱总量乘以 k，得到铁路量级的估计。苏州为 10,887,400 ÷ 125,990,305 ≈ 0.08641，全省为 25,844,000 ÷ 343,544,040 ≈ 0.07523。两个分母和分子不能组成严格的交通方式分担率，也不能倒过来推断全方式总量。

| 2025 年留出样本 | 假期数 | 图谱换算 | 训练期日均 | 上年同节日均 |
| --- | ---: | ---: | ---: | ---: |
| 苏州全体 | 3 | 12.67% | 22.25% | 缺少春节对照 |
| 苏州共同样本 | 2 | 3.18% | 10.47% | 4.76% |
| 全省共同样本 | 2 | 17.36% | 22.77% | 9.37% |

误差使用 WAPE，即绝对误差之和除以铁路公布量之和。图谱换算的每假期平均绝对误差为苏州 33.81 万、全省 96.82 万，加总偏差分别为 +11.22%、−17.36%。汇总误差用未舍入值计算，下表四舍五入到 0.01 万人次。

| 地区与假期 | 公布量 | 图谱换算 | 训练期日均 | 上年同节日均 | 换算减公布 |
| --- | ---: | ---: | ---: | ---: | ---: |
| [苏州春节](https://szdushi.com.cn/bianmin/baitai/202168.shtml) | 243.13 | 326.84 | 362.91 | — | +83.71 |
| [苏州端午](https://www.sohu.com/a/901302123_121106832) | 136.43 | 130.60 | 136.09 | 137.60 | −5.83 |
| [苏州国庆中秋](https://jtj.suzhou.gov.cn/szjt/xwfbmtjj/202510/cfc4327e70b24d18b8dc233afb4acdfc.shtml) | 420.93 | 432.83 | 362.91 | 395.59 | +11.90 |
| [全省清明](https://tj.jiangsu.gov.cn/art/2025/4/8/art_85272_11536621.html) | 411.00 | 304.23 | 323.05 | 389.00 | −106.77 |
| [全省五一](https://finance.jschina.com.cn/js/202505/t20250506_s68196346e4b0044ce9b66b35.shtml) | 704.50 | 617.63 | 538.42 | 622.00 | −86.87 |

苏州春节占 3 个假期绝对误差的 82.5% 左右。共同样本只剩端午和国庆中秋，图谱与上年同节法各胜一次。全省清明、五一两次均以上年同节法更接近公布量。样本很小，无法证明某种方法在所有节日或日常出行上稳定占优。

## 训练资料与取舍

| 训练窗口 | 铁路量（万） | 来源和处理 |
| --- | ---: | --- |
| 苏州 2023 国庆中秋 | 354.68 | [苏州发布](https://m.thepaper.cn/baijiahao_24855650) 两个分项相加多 0.01 万，取公布总量。 |
| 苏州 2024 清明 | 152.10 | [市政府网站](https://www.suzhou.gov.cn/szsrmzf/szyw/202404/b1a6bec7bbee4358b45a3a0e9a347c2b.shtml) 给全市总量，未分方向。 |
| 苏州 2024 端午 | 137.60 | [监测报告转载](https://www.sohu.com/a/785432218_121106832) 给全市总量，未分方向。 |
| 苏州 2024 中秋 | 98.22 | [监测报告转载](https://www.sohu.com/a/810277080_121106832) 含两个方向，假期受台风影响。 |
| 苏州 2024 国庆 | 346.14 | [苏州都市网](https://m.szdushi.com.cn/news/1728438264192474.shtml) 分项日均乘 7 得 343.56 万，保留公布总量并做替换检查。 |
| 全省 2023 国庆中秋 | 949.40 | [新华日报转载](https://js.cri.cn/20231008/d05dbc1a-4990-9212-5759-4a8d25bf8f76.html) 9 月 29 日至 10 月 6 日。 |
| 全省 2024 春节 | 约 624.00 | [省政府网站](https://www.js.gov.cn/art/2024/2/19/art_60085_11152655.html) 累计超过 624 万，采用公布的日均 78 万 × 8。 |
| 全省 2024 清明 | 389.00 | [省政府网站](https://www.js.gov.cn/art/2024/4/8/art_60095_11212011.html) 4 月 4 日至 6 日。 |
| 全省 2024 五一 | 622.00 | [交汇点报道转载](https://finance.sina.cn/2024-05-06/detail-inauihuv5686313.d.html) 5 月 1 日至 5 日。 |

2025 年苏州端午来自转载。这次检验中未找到它的官方原稿。全省不同年份分别见于铁路集团及交通部门的通报，统计口径和修订时间仍可能有差异。铁路通报在测量对象上独立于平台流动估算，没有材料能证明所有上游校准输入与每份通报统计独立。

另有两种容易混淆的范围。[江苏铁路七天运输期](https://doss.xhby.net/zpaper/jsjjb/pc/att/202507/04/e1244c47-cce1-4da1-8d78-3bd6807deb82.pdf)统计 2025 年 4 月 30 日至 5 月 6 日共 947 万人次，法定五一假期为五天。2025 年[盐城站](https://ycjtj.yancheng.gov.cn/module/download/downfile.jsp?classid=0&filename=638b3ea6247844c7b8ef78552a02756a.pdf#page=6)铁路客流 1,341.47 万，而[盐城市公报](https://www.yancheng.gov.cn/col/col82/index.html)给出全市铁路客运量 2,318.7 万。两者不互相替代。

## 结论有多稳？

每行重新拟合一个比例，始终保留每组全部检验假期。固定线路使用了检验期的披露状态，只是事后诊断。下表不能用来选择误差最小的口径上线。

| 改动 | 苏州 WAPE | 全省 WAPE |
| --- | ---: | ---: |
| 主分析 | 12.67% | 17.36% |
| 加回名录外已披露记录 | 12.70% | 17.37% |
| 仅使用 79 天全有值的方向 | 11.77% | 16.94% |
| 只用省内线路 | 9.45% | 17.61% |
| 2024 年国庆按日均分项折算 | 12.49% | — |
| 去掉 2024 年国庆 | 12.50% | — |
| 加入范围存疑的[苏州 2024 年春节](https://news.2500sz.com/doc/2024/02/20/1065242.shtml) | 11.48% | — |
| 训练时剔除两条搜狐转载 | 10.63% | — |
| 去掉日均近似的 2024 年春节 | — | 9.13% |

苏州固定线路保留 706 个省外方向中的 284 个，全省保留 4,589 个中的 968 个。未披露方向往往具有选择性。加回名录外记录对这次检验影响很小，不能据此认定其余漏报同样很小。

每次删除一个训练窗口再拟合，苏州的误差介于 10.76%–19.10%，全省介于 9.13%–20.50%。这些范围描述对样本选择的敏感性，不能当作置信区间。删去全省 2024 年春节，换算误差会低于上年同节的 9.37%。这里删掉了整段假期，不能把变化归因于舍入本身。

## 复现和下一步

在仓库根目录运行，前两项离线检查已提交的数据、误差和 CSV。第三项测试未来的同口径数据工具。最后一项需要[固定版本源文件与 Python 环境](METHODS.md)。

```sh
node research/regional.cjs
node tests/regional.cjs
python tests/local_od.py
python research/check_regional.py ../atlas-sources
```

有意重建时依次运行 `node research/regional.cjs --write`、`node tests/regional.cjs --write`。独立路径使用 DuckDB 对原始长表按日期和地区重新连接，以分数计算基准比例和误差。每条通报为人工整理，自动测试只能核对计算与内部一致性，不能替代对报道内容和计数口径的人工判断。

真正的区域校准还需要逐日、分出发地和目的地、包含自驾或具有透明全方式扩样方法的独立人次。[离线模板、检验门槛和数据需求](LOCAL-OD.md)用于评估新资料，不会改写地图。

## English

Rail counts offer a local check on holiday travel. They cannot identify the number of missing all-mode trips. This retrospective study matches 14 published totals to a fixed list of 15 holiday windows in each of two overlapping geographies. There were 16 excluded geography–holiday combinations. Several figures are from secondary reports. Inputs use contemporaneous atlas estimates. This is a historical comparison with reported passenger volumes.

For Suzhou, a ratio fitted on five 2023–24 holidays estimates rail arrivals plus departures with 12.67% WAPE across three 2025 holidays. The training daily mean had 22.25% WAPE. Only two holidays have matching prior-year reports. On those, scaling yields 3.18% versus 4.76% for last year's daily volume adjusted for length. Each wins once. For Jiangsu departures, four training holidays and two test holidays give 17.36% versus 9.37% using the prior holiday. Removing the rounded 2024 spring period changes the first figure to 9.13%. No adjustment is applied to any route. The [interactive comparison](https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#view=local&lang=en&series=suzhou&sample=all), [CSV](rail-check.csv) and [source ledger](../research/regional-sources.json) give details. For reconstruction, use the commands above.
