# 方法与复现 · Methods and replication

**年度趋势与预测**的代码和复算方法单列在[年度模型说明](OUTLOOK.md)。该模块用 2021–2025 年完整日的人次估算学习季节变化，按月汇总，检验 1 年和 2 年的数据间隔。2020 年保留合格月份，2026 和 2027 年均为推算。它和下文的次日回测采用不同的训练窗口、指标与预测目标。

For the 2026–27 outlook, see the [annual design and checks](OUTLOOK.md#english). Run `python research/outlook.py`, `python tests/outlook.py`, `node tests/outlook.cjs` and `python tools/outlook-card.py` from the repository root. Tests use the published daily subsets and calendar plans.

[图谱](https://jiangsu-flow-atlas.russetshore512.chatgpt.site) · [苏沪 14 市](SHANGHAI.md) · [江苏 13 市](COVERAGE.md) · [English overview](../README.en.md) · [来源与使用范围](SOURCES.md)

## 1. 从原始发布物重建

已提交的 `web` 目录可直接运行。以下步骤适用于希望检查数据处理、重建图谱或重复实验的人。在仓库根目录运行，建议使用 Python 3.12 虚拟环境和 Node.js 18.17 或更新版本。脚本使用断言检查数据，请不要开启 Python 的 `-O` 选项。

### 不下载原始长表

```sh
node tests/atlas.cjs
node tests/shanghai.cjs
node research/shanghai-tables.cjs --check
node research/verify-cases.cjs
node research/review-tables.cjs --check
node research/regional.cjs
node tests/regional.cjs
python tests/local_od.py
python -m pip install -r research/requirements.txt
python research/hindcast.py web/data/flows.json web/data/hindcast.json
python research/validate_hindcast.py web/data/flows.json web/data/hindcast.json
python research/holiday_model.py
python research/delta_model.py
node tests/atlas.cjs
```

已有 NumPy 时整个流程可以断网完成。`node research/review-tables.cjs --check` 核对 277 条部分缺失方向和 21 条跨省待复核值。去掉 `--check` 会重新生成 `docs` 下的两张 CSV 表。`validate_hindcast.py` 会逐日检查测试资格、结果和指标，同时用增广最小二乘独立复算岭回归。两套模型都用时间扰动测试检查目标日及其后的数值变化不会改变当日预测。该测试只约束项目内的特征生成与预测过程，上游数据经过事后全国校准。

### 重建来源数据并检查缺失

```sh
python -m pip install -r research/requirements-rebuild.txt
python research/extract.py ../atlas-sources --download
python research/hindcast.py web/data/flows.json web/data/hindcast.json
python research/validate_hindcast.py web/data/flows.json web/data/hindcast.json
python research/holiday_model.py
python research/data_audit.py ../atlas-sources --download
python research/shanghai.py ../atlas-sources --write
python research/delta_model.py --write
node research/shanghai-tables.cjs
node tests/shanghai.cjs
python research/check_display.py ../atlas-sources
python research/check_display.py ../atlas-sources --include-shanghai
node research/regional.cjs
node tests/regional.cjs
python research/check_regional.py ../atlas-sources
python research/calibration.py ../atlas-sources
node research/verify-cases.cjs
node research/review-tables.cjs --check
node tests/atlas.cjs
```

首次从 Figshare 下载约 432 MB 的 Parquet 文件和两个小型工作簿，下载项均按 SHA-256 校验。`--download` 只获取本地没有的文件。也可手动下载 v3 的同名文件放到 `../atlas-sources` 后去掉该参数。重建会覆盖仓库内对应的派生文件。若要保留修改，请先在独立副本中运行。不同操作系统或 zlib 版本的压缩字节可能不同，解码值应一致。

### 只核对公开版，不重新生成数据

先将 [v3 合并长表和地区名录](SOURCES.md)放入 `../atlas-sources`。以下命令不会改写图谱。`check_display.py` 直接查询原始出发地、目的地和数值，另用 Node.js 调用网页的解码与每日查询函数。它逐一比较含空值在内的 20,859,072 个位置，并验证同日排名、合计和份额。这个检查覆盖数据处理逻辑，不涉及浏览器绘图。

```sh
python research/check_display.py ../atlas-sources
python research/check_display.py ../atlas-sources --include-shanghai
python research/shanghai.py ../atlas-sources
python research/delta_model.py
node tests/shanghai.cjs
node research/shanghai-tables.cjs --check
```

取得[校准工作簿](SOURCES.md)后，还可单独运行下面的命令。程序依据工作簿的地区、日期和聚合说明，从长表逐项复建 55 个对照估算值，检查 110 个日总量和 9 个月总量的比例，再比较原尺度、假设整体乘 1.31 和名录内跨城口径。不会改动图谱或写出第三方观测表。

```sh
python research/calibration.py ../atlas-sources
```

### 逐行比较两个数据格式

全量核对需额外下载 6 个年度 ZIP，共 1,831,179,197 字节。脚本先核对各文件的字节数、Figshare MD5 和本项目记录的 SHA-256。再按日期逐张打开工作表，把出发地、目的地和整数人次作为三元组，保留重复次数后排序比较。为节省内存，按年读取长表，分批解压日表。读取器仅支持这个版本的 Excel 结构，遇到其他行格式会停止。

```sh
python research/full_check.py ../atlas-sources --download
```

也可手工将 v3 的 `DIMNet-CPC_daily_excel_YYYYv1.0.zip` 放到 `../atlas-sources/years`，移除 `--download`，按需添加 `--years 2024 2025` 或 `--workers 2`。结果见[两种文件是否一致](COVERAGE.md#两种文件是否一致)。 输出末两列单列沪苏重叠行与上海新增行。[上海扩展](SHANGHAI.md)列出六年分项。

另有轻量抽查供小流量网络使用。需要 `curl` 和能访问 Figshare 的网络。脚本按 HTTP Range 读取六个年包的 ZIP 目录和 23 张日表，检查样本的 CRC，再用 openpyxl 独立读取。缓存位于来源目录的 `spot` 下。抽查本身不校验六个压缩包的完整内容。

```sh
python research/crosscheck.py ../atlas-sources
```

### 底图与封面

可选地图重建使用单独下载的四个 Natural Earth 1:10m 矢量包。脚本固定校验值，不会静默切换到新版底图。城市坐标和省界经过近似、简化与裁剪，地图只用于表示联系方向。

```sh
python tools/basemap.py ../atlas-sources/geography --download
```

生成封面是可选步骤。`node tools/cover.cjs` 使用 `@napi-rs/canvas` 0.1.100 和中文字体，将 2025-10-01 的南京流出值绘制在 `web/cover.png`。预览与模型运行均不依赖该包。

## 2. 数据结构与统计规则

上海是单个直辖市节点。前端保留江苏 13 市矩阵，按日期合并 26 个上海方向，得到 14 × 14 矩阵。两种范围的年度总量、排名和预测分别计算。[上海口径](SHANGHAI.md)提供逐日复核表和来源。

- `web/data/flows.json` 以 `YYYYMMDD` 为键。每个数组是 13 × 13 行优先矩阵。城市按 320100 到 321300 排序，行表示出发，列表示到达。对角线不适用。其余 `null` 表示未披露，0 只用于源文件明确给出的零。
- `web/data/outside/00.bin` 至 `25.bin` 以 `2 × 城市下标 + 方向` 编号，流出为 0，流入为 1。按 `names.json` 中的 353 个地区逐列存放，每列含升序的 2,043 个日期。起始值及未披露哨兵为 −1。逐日差分后按 ZigZag、变长整数和 gzip 编码，浏览器还原为按日的 Int32Array。每次选取一个城市和方向只需加载一个切片。
- `web/data/omitted.json` 按同一日期和 26 个方向提供名录外行数与合计人次，空位表示没有相应源表行。它与 `audit.json` 仅用于核查，未叠加到线路上。
- `shanghai.json` 按江苏城市顺序记录每日 26 个方向。每组先存江苏到上海，再存上海到江苏。`omitted` 按上海流出、流入顺序列出名录外记录。`outside/26.bin` 和 `27.bin` 为上海流出、流入的其他地区，复用原有列序，上海自身所在列始终缺失。
- `municipality.json` 单列上海年度指标及来源。`delta.json` 提供苏沪范围独立训练的回测结果与敏感性检查。
- `web/data/context.json` 是按年手工整理的城市指标和对应来源。缺少可信、同口径依据时使用 `null`。人口、当年价 GDP、公路客运量及里程均未充当逐日流量校准变量或预测输入。
- `hindcast.json` 保存基础方法、参考估计、日期和排除原因。`calendar.json` 保存前一日基线、假日扩展、日历和分组结果。两个文件内的 WAPE 已乘 100，`audit.json` 和浏览器评分函数用比例。
- `data_audit.py` 会记录名录筛选、缺口、全表对照、极端值及敏感性结果。[覆盖报告](COVERAGE.md)列出每个阈值和解释范围。

地图展示所选方向的已收录估算量。每日占比分母为该日、该市、所选方向和范围内的记录之和。按自然日计算前一日差异，存在缺口或异常提示时暂停展示该差异。双城和年度城市对照仅用所选网络全部方向有值的日期，江苏要求 156 个，苏沪要求 182 个。两城占比为双向合计除以该网络全部方向总和，每个方向只计一次。人口等指标采用同年有值城市的平均并列秩，计算 Spearman 相关。缺少变异或不足三市时不计算相关系数。

## 3. 四个可以复算的案例

- [上海与苏州](SHANGHAI.md)的国庆出行变化按 91 对城市核验。运行 `node research/shanghai-tables.cjs --check` 可复核 8 天的双向人次、排名及第二名人次。以下三例沿用江苏省内范围。

- **苏州与盐城。** 2025 年 1 月 25–27 日，苏州至盐城 984,356 人次，反向 96,610 人次。2 月 1–3 日分别为 132,961 和 849,036。正向占比按整个窗口的正向合计除以双向合计。两段均为周六至周一，前段包含一个调休工作日，后段在春节假期。按 78 对城市两个窗口的净差变化绝对值排序，苏盐最大。
- **南京与扬州。** 2025 年 3 月的 10 个周末日与 21 个周一至周五分别求双向日均，前者高 43.13%。按周末与周中日均之差排序，这一对的绝对增量最大。
- **无锡与苏州。** 2025 年 3 月双向合计 16,947,056 人次，居全省 78 对城市首位。同期省内合计 161,515,067 人次。

这些是事后挑选的描述性案例。不能从交通联系直接识别返乡、长期迁移、旅游动机或政策效应。另见[全国换算系数对三个案例的影响](COVERAGE.md#换算系数会改变首页结论吗)。运行 `node research/verify-cases.cjs`，在 `scaleSensitivity` 字段查看逐日占比的范围、平均值和每日第一名检查。

## 4. 次日预测回测

**苏沪 14 市**分别预测去往区域内其他 13 市的估算人次。按下述同一时间规则筛选，训练 357 天，选参 352 天，重拟合 709 天，检验 300 天。基础岭回归选中 1，节假日扩展选中 10。两者在 4,200 个城市日上的 WAPE 分别为 7.51% 和 6.58%。详见[苏沪回测](SHANGHAI.md)。

**以下样本量和指标只对应江苏 13 市。** 参考目标为某市某日流向省内其余 12 市的估算人次。每个城市分别训练。完整的目标日和第 1、2、3、7、14、21、28 个自然日滞后值是五种方法的共同入选条件。

| 阶段 | 规则 | 天数 |
| --- | --- | ---: |
| 训练 | 2023 年，可用 2022 年 12 月构造滞后 | 357 |
| 选正则化强度 | 2024 年，按城市日整体 WAPE 最小选择 | 358 |
| 重新拟合 | 2023–2024 年合并后冻结参数 | 715 |
| 回测 | 2025 年逐日模拟，目标日不全排除 9 天，滞后不全另排除 56 天 | 300 |

**基础模型**使用七个滞后值及过去四周同星期日中位数的对数、星期、两组年度正余弦和固定日期标记。对数目标使用带截距的岭回归，训练集标准化，截距不惩罚。候选惩罚系数为 0.1、1、10、30、100、300、1000。两套模型均在 2024 年选中 1。输出经指数还原并四舍五入到人次。

**节假日扩展**加入已排定的休假、调休上班、假期首尾日和前后一天、春节及前后七日等标记，并为滞后 1 天、7 天添加对应的部分日历信息。分组依次识别假期、调休班、假期相邻日和其他日期。参考[国务院办公厅安排](../research/holidays.json)。节假日版在检查基础版 2025 年结果后设计，属于探索性重复比较。

| 方法 | WAPE | MAE，每个城市日人次 |
| --- | ---: | ---: |
| 前一日 | 11.43% | 50,291 |
| 上周同日 | 18.93% | 83,254 |
| 过去四周同日中位数 | 13.56% | 59,623 |
| 基础岭回归 | 7.86% | 34,575 |
| 节假日岭回归 | 6.91% | 30,374 |

WAPE = 所有城市日绝对误差之和 ÷ 所有城市日参考估计之和。MAE = 绝对误差之和 ÷ 城市日数。先对城市逐个取绝对值，再加总，避免正负误差抵消。

节假日扩展在 300 天中的 168 天降低了全省逐市绝对误差和。27 个假期日 WAPE 从 16.96% 降至 12.28%，261 个常规日从 5.67% 降至 5.61%。其他两组只有 4 个调休工作日与 8 个假期相邻日，样本较少。过滤全国异常提示日的敏感性结果见[核查报告](COVERAGE.md)。

**局限。** 假设前一天的参考估计已知，未模拟实际发布延迟。DIMNet-CPC 来源使用事后校准，模型回测与现实客流测量的误差属于两个不同问题。下一次独立评价需要提前固定规则、保留全新的时间段，并获取同口径外部客流参照。

## 5. 本地铁路客流核验

[研究设计、结果与敏感性](REGIONAL.md)记录了 15 个假期窗口与 14 条本地通报，按地区独立换算，2025 年留出检验。上述 `check_regional.py` 以原始长表复核网页中的聚合结果。地图与次日回测不使用铁路系数。

## 6. Running the checks in English

For Shanghai, run `node tests/shanghai.cjs`, `node research/shanghai-tables.cjs --check` and `python research/delta_model.py`. With the pinned raw files in place, `python research/shanghai.py ../atlas-sources` checks both Shanghai binary slices and the cross-border JSON against the original. The two networks have separate targets, masks and fitted parameters. See [Shanghai](SHANGHAI.md#english).

Run the shell blocks above from the project root. The first block checks the bundled data without downloading third-party inputs. The second block rebuilds Jiangsu flows and diagnostics from pinned Figshare v3 files. Use `check_display.py` to check the bundled files against the original Parquet through the daily query function. Run `python research/calibration.py ../atlas-sources` to reconstruct all 55 validation estimates and test a uniform 1.31 multiplier. For a complete daily XLSX comparison, `python research/full_check.py ../atlas-sources --download` retrieves another 1.83 GB in six archives. The alternative `crosscheck.py` requests only the central directories and 23 dates and uses a separate openpyxl parser. City statistics are curated separately with sources in `context.json`.

A target is a city's daily departures to the other twelve Jiangsu cities. All methods share the same complete target and lag mask. The observational unit for absolute errors is one city on one date. The 2025 backtest fixes both fitted models after 2024 and assumes prior-day estimates are available. The calendar extension was designed after inspecting the baseline test. It is exploratory. The upstream series was retrospectively calibrated, so this exercise does not demonstrate live forecasting performance.
