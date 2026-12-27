# 如何检查一条线路能否校准

[本地铁路核验](REGIONAL.md) · [空白 CSV](../research/od-template.csv) · [口径说明模板](../research/od-scope.template.json) · [离线程序](../research/local_od.py)

当前没有取得满足全部条件的江苏或上海出发地—目的地对照表。程序只用于将来的独立检验。它不会改动图谱、联网或自动发布结果。请把真实对照文件保存在仓库外。不要使用个人轨迹、车牌、设备号、手机号或其他可识别个人的数据。

## 可以交给数据提供方的需求

> 希望核验江苏省内及江苏与上海间出行的规模和方向。优先使用已经汇总的逐日、地级市到地级市、单向完成出行人次，日期按北京时间自然日计算。建议覆盖 2023–2025 年，首批可先看上海与苏州、苏州与盐城、南京与扬州三个城市对，两个方向分列。请尽可能同时包括工作日、普通周末和节假日。只需四列，即日期、出发地级市、到达地级市、完成出行人次。
>
> 希望随表说明行政边界、跨日和换乘如何计数、自驾覆盖、去重与抽样扩样规则、误差或修订记录，以及缺失和小样本抑制规则。请注明数据来源是否独立于百度迁徙、DIMNet-CPC 及其校准资料，是否可用于研究和公开汇总。如果只能提供单一方式或部分地区的数据，也请明确范围，以便另行分析。

如有 2026 年或以后的资料，应单独保留，并等可比图谱数据发布后再检验。对于未披露的小样本或空缺日期，跳过该行。仅有确证零出行时才填 0。

## 范围和格式

- 在每份表中只用一种来源和计数口径。必须覆盖全部交通方式及人群，包括自驾，或有可核验的全方式扩样过程。客票、单站到发、机场吞吐、游客、道路车辆、日活用户、独立设备等都不能直接填入。
- CSV 为 UTF-8，首行固定为 `date,origin,destination,observed_trips`。日期用 `YYYY-MM-DD`，地级市全名含“市”，人次填非负整数。每个自然日、出发地、目的地组合只保留一条。不能把双向合计平分。默认只接受江苏 13 市内部方向。启用 `--include-shanghai` 后可包含“上海市”，按直辖市全域核对，不接受区县、单个车站或市内出行。
- 复制 JSON 模板并记录资料出处、统计方法、独立性证据。保持单位和范围字段不变。逐条核实四个声明后，才可将对应的 `false` 改成 `true`。如无法确认，请直接保留原状态，不进入校准流程。程序只校验声明和格式，不能验证提供方是否正确测量或扩样。
- 请独立保存来源、授权范围、取得日期及版本。仅在具有相应权限的环境中使用新的汇总数据。`private-od/` 已在 Git 忽略列表中，仓库外的本地目录更合适。

## 运行

使用 Python 3.10 及以上版本，在仓库根目录运行。先执行仅含合成数据的测试。

```sh
python tests/local_od.py
python research/local_od.py ../private-od/daily.csv ../private-od/scope.json
python research/local_od.py ../private-od/daily.csv ../private-od/scope.json --include-shanghai
```

两条核验命令按研究范围选一条。默认每天要求 156 个方向齐全。启用上海时，文件中的所有城市对都要求该日 182 个方向齐全。元数据中 `space` 的城市层级包含直辖市整体，若边界或定义不符，不应声明可比。

每个方向单独划分 2023–2024 年训练和 2025 年检验。剔除图谱整日缺失、目标方向缺失、所选网络不完整或触发全国规模与稀疏提示的日期，列出被剔除日期和原因。为防止个别日期决定倍率，工具设置最低演示门槛，训练至少 28 天且跨 3 个自然月，检验至少 14 天且跨 2 个月。门槛只防止数据过少，达标也不保证代表性。缺样时输出 `insufficient_support`，出现无法计算的零总量时输出 `undefined_scale_or_error`。

候选倍率为训练观察量之和除以同期图谱量之和。`raw` 与 `scaled` 分别报告检验期原始和换算后的 WAPE、平均绝对误差及加总偏差。`test_wape_change_pp` 为换算后减原始的百分点差，负值表示在这批样本中误差下降。另按月份检查方向是否一致。检验期观察量不参与拟合。即使误差下降，仍须检查季节、工作日结构、年度漂移、覆盖和来源不确定性，并用后续独立时期复验。不能把一个方向的结果推广至其他线路。

## English

This offline diagnostic accepts only daily, directional, prefecture-to-prefecture counts for journeys covering all modes, including private cars. Comparable definitions and source independence require human review. Use one source per file. Never include personal records. The script estimates one ratio per direction from 2023–24, checks it on 2025, and reports unadjusted and scaled errors plus exclusions. Its minimum day and month thresholds guard against very sparse examples and do not guarantee representativeness. No real all-mode local reference data are included. Add `--include-shanghai` to accept 上海市 as a single city-wide unit. This requires a full 182-direction day for every pair in that run. The default still uses the 156 Jiangsu-only directions.
