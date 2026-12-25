---
title_id: 'Prediksi Energi RAN White-Box: xAI untuk Potensi Hemat Biaya'
title_en: 'White-Box RAN Energy Prediction: xAI for Potential Cost Savings'
excerpt_id: 'Model EBM per sel yang membedah prediksi jadi kontribusi Watt dan mengestimasi potensi penurunan biaya energi RAN - sebagai simulasi, bukan klaim hemat terukur.'
excerpt_en: 'A per-cell EBM that decomposes predictions into Watt contributions and sizes the potential RAN energy cost saving - as a simulation, not a measured saving.'
category: XAI
status: experiment
year: '2026'
metrics:
  - { k: 'R² 5G', v: '0.510' }
  - { k: 'MAE 5G', v: '37.6' }
tags: ['xAI', 'White-Box Model', 'EBM', 'InterpretML', 'NetData', 'Energy Efficiency']
tags_en: ['xAI', 'White-Box Model', 'EBM', 'InterpretML', 'NetData', 'Energy Efficiency']
stack: 'Python · InterpretML (EBM) · scikit-learn · pandas'
dataset: 'Tsinghua NetData (4G & 5G, terpisah per RAT)'
role_id: 'Solo researcher'
role_en: 'Solo researcher'
impact_id: 'Simulasi hemat RRU Rp 14,1 jt/2 hari (4G, skenario mid)'
impact_en: 'Simulated RRU saving Rp 14.1M/2 days (4G, mid scenario)'
cover:
  kind: bars
  title: '5G MAE (Watts)'
  items:
    - { label: 'Dummy', value: 60.8 }
    - { label: 'Linear', value: 45.4 }
    - { label: 'EBM', value: 37.6, hot: true }
---

RAN base stations keep drawing substantial energy precisely when their traffic is near zero. In NetData, the lowest-traffic quartile carries only 0.43% of 4G traffic but 19.72% of RRU energy; in 5G the figures are 0.25% of traffic and 15.73% of energy. The practical question: which cells qualify as saving candidates, and can we show a network engineer the *reason* behind a prediction?

## The design decisions that matter

The target is modelled **per cell (cell-level RRU)**, not per site. BBU energy is excluded from both target and features: BBU is a per-site quantity repeated on every cell row, so adding it per row would double-count multi-cell sites. The 5G sleep/shutdown columns are also dropped, because they record a policy already in effect in the same slot; using them would leak the very decision being modelled.

The main model is an **Explainable Boosting Machine (EBM/GA²M)**, a white-box model: every prediction is the sum of an intercept (the cell idle floor) plus per-feature contributions plus per-pair contributions, all in Watts. Baselines are linear/Ridge regression and a dummy mean. Validation uses `GroupKFold` by Base Station ID, so scores come from sites the model has never seen. 4G and 5G are always trained and reported separately, because their scales and idle floors differ greatly.

| RAT | Model | MAE | R² |
|---|---|---:|---:|
| 4G | Dummy (mean) | 42.415 | ~0.000 |
| 4G | Linear (E2) | 40.007 | 0.142 |
| 4G | **EBM (E2)** | **39.335** | **0.164** |
| 5G | Dummy (mean) | 60.762 | ~0.000 |
| 5G | Linear (E2) | 45.366 | 0.382 |
| 5G | **EBM (E1)** | **37.575** | **0.510** |

## Reading the results honestly

In 5G the EBM is clearly useful: MAE 38% below the dummy and 19% below linear. In 4G the EBM wins only narrowly (7% below the dummy), and its local breakdown explains why: the 92.1 W intercept dominates and every feature contribution is only a few Watts. By contrast, 5G moves by tens of Watts above its 138.1 W idle floor. The extra engineered features (zero-traffic indicator, traffic per user) barely change MAE in either RAT, and the E4 tuning probe on a single fold does not help either. This is an information limit of the data, not a tuning limit.

![5G EBM shape functions](./images/5g_shape_functions.png)

*5G shape functions: the PRB contribution rises steeply then saturates around +50 W, while users follow up to about +50 W. These are historical associations, not causal laws.*

![5G EBM interactions](./images/5g_interactions.png)

*5G interaction heatmap (top 6 pairs). Colour is the extra Watts from a feature pair, beyond each feature's separate effect. PRB mainly matters when traffic and users are also high.*

## From prediction to potential cost reduction

Predictions are used in aggregate to size low-power candidates: the simulation scenario applies a sleep-saving fraction of 30/50/70% of predicted RRU to slots that pass the load filter. The mid scenario sizes the potential RRU energy saving at **Rp 14,065,417 per 2 observed days in 4G** and **Rp 7,811,977 in 5G** (PLN B-3 Q4 2025 tariff). But these figures are a simulation, not a measured saving, and the conservative arithmetic (after subtracting the upper-bound revenue at risk) is even negative in 5G at the mid scenario (-Rp 868 thousand; breakeven at about a 56% sleep fraction). NetData contains no QoS data and no counterfactual sleep outcomes, so a claim like "sleeping saves this much, safely" cannot be made and is not made.

## Limitations

The data cover only 1 weekday + 1 weekend, and timestamps are `HH:MM` only, so there is no seasonal generalisation and no lag features. The energy unit in the CSV is written as `(W)` while the documentation mentions kWh; conversion to money must wait for confirmation from the data owner. There is a candidate-ranking anomaly in 5G (04:00 slots, PRB 0, predictions around 284-291 W) that must be investigated before the per-cell list is used operationally. Per-cell error is still about 27% of the mean 5G target, so predictions support aggregate planning, never a saving promise for a single named cell.

Full code: [click here](https://github.com/m-nanda/explainable-ran-energy-prediction)
