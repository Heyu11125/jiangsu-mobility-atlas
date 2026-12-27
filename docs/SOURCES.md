# 来源与使用范围 · Sources and attribution

## 图谱与数据

图谱的数据筛选、交互界面、案例分析和预测回测由 [Heyu11125](https://github.com/Heyu11125) 整理。原始城际流量估算的作者和出处如下。

Zhibang Xu, Hua Zheng, Gang Xu & Jinfeng Ma (2026). [Daily Intercity Mobility Networks for Chinese Prefecture-Level Cities (DIMNet-CPC), version 3](https://doi.org/10.6084/m9.figshare.33154163.v3). Figshare.

- [论文 · Daily intercity human mobility estimates across Chinese cities from 2020 to 2025](https://doi.org/10.1038/s41597-026-08296-8)
- [原作者的数据说明、局限和授权范围](https://ndownloader.figshare.com/files/68107294) · [作者的校准代码](https://github.com/xzbang-oliver/DIMNet-CPC) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- [合并长表](https://ndownloader.figshare.com/files/67241432) · [地区对照表](https://ndownloader.figshare.com/files/67241324) · [校准与验证表](https://ndownloader.figshare.com/files/68107297)
- 固定文件和 SHA-256 见 [extract.py](../research/extract.py) 与 [data_audit.py](../research/data_audit.py)。年度 ZIP 的文件编号、长度及抽查日期见 [crosscheck.py](../research/crosscheck.py)，六个整包的 MD5、SHA-256 及逐日逐行核对逻辑见 [full_check.py](../research/full_check.py)。

本项目对作者的模型输出进行地域筛选、排序、编码、汇总、异常标注和派生分析。保留日期、方向及缺失状态，未补零或再乘系数。上述原创模型输出按作者说明适用 CC BY 4.0。平台原始记录、校准参考数据、行政来源等第三方材料不在该许可范围内。本仓库未收录原始平台指数、个体轨迹或作者的校准工作簿。

## 其他资料

- [年度预测](OUTLOOK.md)使用[2023–2025 年放假安排](../research/holidays.json)及[2021、2022、2026、2027 年安排](../research/outlook-holidays.json)。各年链接随数据记录。推算由图谱作者完成。
- [铁路统计与链接](rail-history.csv)记录 2015–2025 年的江苏铁路客运量、上海铁路发送量及 2026 年部分时段通报。铁路数据独立列示，来源机构与城际出行估算的作者不同。

- 上海年度资料单列在 [municipality.json](../web/data/municipality.json)。2020–2024 年取《上海统计年鉴 2025》的[年末常住人口](https://tjj.sh.gov.cn/tjnj/2025tjnj/C02/C0201B.htm)和[当年价地区生产总值](https://tjj.sh.gov.cn/tjnj/2025tjnj/C03/C0301B.htm)历史序列。2025 年分别取[统计公报](https://tjj.sh.gov.cn/tjgb/20260330/e0772941e8e041eaaad2df850b44ef98.html)和[年度经济运行情况](https://tjj.sh.gov.cn/tjxw/20260120/d3f4918a77484c77bed173db6aaef33c.html)。各地发布与修订时间不完全相同。
- 上海公路通车里程和高速公路里程取 [2023 年鉴表 15.1](https://tjj.sh.gov.cn/tjnj/2023tjnj/C1501.htm)及 [2025 年鉴表 15.1](https://tjj.sh.gov.cn/tjnj/2025tjnj/C1501.htm)。[表 15.3](https://tjj.sh.gov.cn/tjnj/2025tjnj/C15/C1503B.htm)列上海跨省市公路旅客发送量，单列为背景，不替代江苏公路客运量。2025 年未核实的交通指标留空。
- 2024 年沪苏铁路日均双向到发量取[《2024 年上海市综合交通发展分析报告》报道](https://export.shobserver.com/baijiahao/html/890550.html)。只用作年度量级参照。铁路与图谱的日期覆盖和方式范围不同。详见[苏沪说明](SHANGHAI.md)。
- 年度指标随 [context.json](../web/data/context.json) 按年记录单位、网址和范围差异。包括江苏省统计局年鉴、统计公报和市级公报等。2025 年部分条目使用转载来源，无法确认的字段保留为空。详见图谱「城市对照」。
- 放假和调休信息依据国务院办公厅的 [2023 年安排](https://app.www.gov.cn/govdata/gov/202212/08/495070/article.html)、[2024 年安排](https://app.www.gov.cn/govdata/gov/202310/25/508678/article.html)和 [2025 年安排](https://www.gov.cn/zhengce/zhengceku/202411/content_6986383.htm)整理。日期与原文网址见 [holidays.json](../research/holidays.json)。
- 区域示意图取自 [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) 公有领域矢量数据。使用 1:10m 行政区、河湖与道路图层，经本项目裁剪、简化与坐标转换。图谱表示城市间联系方向，不描述真实旅行路线，不宜用于测量或导航。
- 全国规模检查引用[交通运输部 2025 年交通运输行业发展统计公报](https://xxgk.mot.gov.cn/jigou/zhghs/202606/t20260618_4207752.html)，江苏口径例子引用[江苏省交通运输厅春运总结](https://jtyst.jiangsu.gov.cn/art/2025/2/24/art_41904_11499189.html)。

- [江苏本地铁路核验](REGIONAL.md)单独记录苏州市及全省公开通报的数字、报道日期、来源网址、筛选理由与假期范围。每条数据见[原始录入表](../research/regional-sources.json)和[复算 CSV](rail-check.csv)。各来源保留自身权利，DIMNet-CPC 的许可不扩展至这些资料。

## 引用建议

使用图谱或导出数据时，请同时注明图谱版本或提交号、访问日期、选取的日期与范围，以及原始数据的作者和 DOI。数据源许可与项目代码分开。当前仓库没有为项目自有代码另行指定开源许可证。

## English

The [annual outlook](OUTLOOK.md#english) uses the original 2020–25 mobility estimates with [calendar plans](../research/holidays.json) and [additional years](../research/outlook-holidays.json). The atlas author produced the projections. [Rail statistics](rail-history.csv) are separate context, with a source for each figure.

The atlas filters and re-encodes estimates, preserves missingness, adds coverage diagnostics and creates summaries, graphics and retrospective model comparisons. Cite the dataset above alongside this project, including your date range, scope, access date and repository commit. Upstream model outputs are covered by the authors’ CC BY 4.0 terms. Third-party platform records, official reference statistics and administrative inputs have separate terms. No raw platform data are bundled. Natural Earth vectors are public domain. No separate open-source licence has been selected for the atlas code.
