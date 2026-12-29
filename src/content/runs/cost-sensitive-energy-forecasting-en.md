---
title_id: 'Dari Prediksi Titik ke Alarm Berbiaya: TCN Multi-Quantile untuk Beban Puncak Pabrik Baja'
title_en: 'From Point Forecasts to Cost-Aware Alarms: Multi-Quantile TCN for Steel Plant Peak Load'
excerpt_id: 'TCN multi-quantile yang memakai kuantil P90 sebagai alarm puncak: recall 86,4% dan biaya simulasi turun 85,6% terhadap tanpa alarm, tetapi TCN Huber yang di-tuning F2 hampir menyamai hasilnya. Keduanya dibaca sebagai simulasi, bukan penghematan terukur.'
excerpt_en: 'A multi-quantile TCN that uses the P90 quantile as its peak alarm: 86.4% recall and 85.6% simulated cost reduction versus no alarm, while an F2-tuned Huber TCN nearly matches it. Both are read as simulations, not measured savings.'
category: Forecasting
status: experiment
year: '2026'
metrics:
  - { k: 'Simulated saving', v: '85.6%' }
  - { k: 'P90 peak recall', v: '86.4%' }
tags: ['TCN', 'Quantile Regression', 'Cost-Sensitive', 'Early Warning', 'Energi Industri']
tags_en: ['TCN', 'Quantile Regression', 'Cost-Sensitive', 'Early Warning', 'Industrial Energy']
stack: 'Python · PyTorch (TCN) · scikit-learn · pandas · statsmodels'
dataset: 'UCI Steel Industry (DAEWOO Steel Co. Ltd 2018, 35,040 rows, 15-minute intervals)'
role_id: 'Solo researcher'
role_en: 'Solo researcher'
impact_id: 'Simulasi biaya h=4: Rp12,5 jt vs Rp86,6 jt tanpa alarm selama 30,96 hari test'
impact_en: 'Simulated h=4 cost: Rp12.5M vs Rp86.6M with no alarm over 30.96 test days'
cover:
  kind: bars
  title: 'Simulated total cost at h=4 (Rp millions)'
  items:
    - { label: 'Never Alarm', value: 86.6 }
    - { label: 'Huber Raw', value: 23.0 }
    - { label: 'Huber F2', value: 12.5 }
    - { label: 'MQ P90', value: 12.5, hot: true }
---

An accurate-on-average point forecast can still be poor operationally. In the DAEWOO Steel Co. Ltd data (UCI Steel Industry, 2018, 35,040 rows at 15-minute intervals), mean load is only 27.39 kWh, but P90 reaches 78.08 kWh, P95 99.04 kWh, and the maximum 157.18 kWh. These rare peaks are what trigger demand costs and disrupt operations, while symmetric losses such as MSE or Huber pull predictions toward the centre of the distribution. Weekday load is also 2.87x weekend load (33.62 vs 11.73 kWh), and 45.41% of rows sit below an 85% power factor. The question is not "what is tomorrow's average load?", but "when must we raise an alarm early enough to act?".

![Right-skewed Usage_kWh distribution](./images/steel_peak_distribution.png)

*The Usage_kWh distribution is strongly right-skewed: the plant runs at low load most of the time, and the expensive part is the right tail. This is why a symmetric loss is not enough and upper quantiles matter more than a point.*

## The design decisions that matter

The model predicts **two variables jointly for 16 steps ahead (4 hours)**: active load `Usage_kWh` and lagging reactive energy `Lagging_Current_Reactive.Power_kVarh`. Both are needed because their cost rules differ: peaks are read from kWh, while excess reactive power is read from the ratio `kVArh > 0.62 x kWh`, with idle (below 10 kWh) and active operating modes separated so compensation is not over-applied while the plant is nearly idle.

The history window is **288 steps (3 days)**, because the weekend-to-weekday transition is sharp; the TCN encoder receptive field of 509 steps covers the whole window. Past features number 11 (6 continuous electrical variables, ordinal Load_Type, 4 cyclical calendar features). Known future features are only the same 4 cyclical calendar features, so nothing leaks in from future variables.

The data split uses **middle-of-quarter blocks** for validation and test (1,046 rows per quarter each, 2,972 windows in total), with a 304-step gap (about 3.17 days) between blocks. Scalers are fit on train data only (19,688 windows). Regression evaluation covers all 16 horizons (47,552 predictions), while the cost simulation uses one operational horizon, h=4 (60 minutes ahead, 2,972 unique timestamps, about 30.96 days).

## Two models, one causal backbone

| Model | Loss | Output | Best epoch | Val loss |
|---|---|---|---:|---:|
| TCN Huber | Huber | One point per target | 27 | 0.13782 |
| TCN Multi-Quantile | Pinball | P10, P50, P80, P85, P90, P95 per target | 14 | 0.10334 |

Those two validation losses cannot be compared directly as evidence of which model is better, because they are measured in different losses (Huber for points, pinball for quantiles). The fair comparison is in the results table below. Alarm rules are chosen on the validation set with F2 (recall weighted above precision, because a missed peak costs more than a false alarm): Huber picks a 39.5 kWh threshold (validation F2 0.637), and Multi-Quantile picks the P90 quantile as its peak signal (validation F2 0.649), with P50 used for the kVArh ratio check.

## Reading the results honestly

| Model | MAE kWh | RMSE kWh | Precision | Recall | F2 |
|---|---:|---:|---:|---:|---:|
| Seasonal Naive | 16.868 | 29.866 | 0.354 | 0.378 | 0.373 |
| TCN Huber (raw) | 9.871 | 17.540 | 0.708 | 0.495 | 0.527 |
| TCN Huber (F2-tuned) | 9.871 | 17.540 | 0.317 | 0.882 | 0.651 |
| TCN Multi-Quantile (P50 + P90) | 9.855 | 18.113 | 0.348 | 0.864 | 0.666 |

The correct reading is not "Multi-Quantile is a more accurate forecaster". Its point MAE ties Huber, and its RMSE is worse. Its edge is in the alarm operating point: P90 catches 86.4% of peaks versus 49.5% for raw Huber and 37.8% for seasonal naive. Yet Huber with its threshold shifted on validation catches 88.2% of peaks, slightly more, at slightly lower precision. On the second target the picture is no better either: kVArh alarm recall in active operating mode drops to 0.443 (Huber 0.491), while idle operating mode is nearly unchanged (0.957 vs 0.945).

![P10-P90 range around the highest test-set peak](./images/steel_peak_interval.png)

*The P10-P90 range of the Multi-Quantile TCN at horizon h=4 around the highest test-set peak. The P90 line crosses the 78.08 kWh threshold earlier than the P50 median. This band expresses uncertainty, not a guaranteed calibrated interval.*

## From prediction to cost simulation

The h=4 cost simulation uses the Moderate scenario from `COST_MOD`: the PLN I-3/TM industrial peak-period energy tariff of Rp1,553.67/kWh and the excess reactive energy tariff of Rp1,114.74/kVArh as benchmarks, plus operational assumptions for missed-event and false-alarm costs.

| Alarm strategy | Simulated total cost (30.96 days) |
|---|---:|
| Never Alarm (no model) | Rp86,648,135 |
| Seasonal Naive | Rp38,670,523 |
| TCN Huber (raw) | Rp23,010,116 |
| TCN Huber (F2-tuned) | Rp12,519,887 |
| TCN Multi-Quantile (P50 + Peak P90) | Rp12,473,736 |

Multi-Quantile is the cheapest, but only 0.4% below F2-tuned Huber, and both sit 85.6% below the no-alarm scenario. Multi-Quantile's remaining practical edge is a lighter alarm burden at h=4: 18.1 peak false alarms per day versus 23.4 per day for F2-tuned Huber. The Rp12.5M figure is a simulated total over the test period, not a bill and not a measured saving.

![h=4 simulated cost components per model](./images/steel_cost_components.png)

*Simulated h=4 cost components. For Multi-Quantile the largest remaining cost is actually peak false alarms (Rp5,610,000), not missed peaks (Rp6,233,155). That trade-off is what high recall buys.*

## Limitations

The 78.08 kWh peak threshold is the P90 of the **entire dataset**, not a verified contractual limit. The source notebook itself states this figure must be recomputed from train data only and the experiment rerun if it is not an external limit, so every alarm metric in this article is conditional on that threshold. The Rupiah costs are simulation assumptions: PLN tariffs are used as an Indonesian benchmark for a Korean plant's 2018 data, part of the components (missed events, false alarms, idle overcompensation) are operational assumptions, and the simulation models neither demand charges from monthly maximum power nor per-timestamp WBP/LWBP tariff variation. Alarms are chosen by F2, not by direct cost optimisation. Each model is trained once with seed 42, so there is no measure of seed-to-seed variation. The quantile band is not proven to be calibrated. Finally, horizon h=4 means an alarm is available 60 minutes before the event by construction; there is no operational validation that operators actually respond inside that window. This project is a notebook experiment, with no serving and no integration into any plant system.

Full code: [click here](https://github.com/m-nanda/cost-sensitive-energy-forecasting)
