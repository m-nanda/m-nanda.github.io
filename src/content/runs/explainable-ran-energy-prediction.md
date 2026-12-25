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
tags: ['xAI', 'Model White-Box', 'EBM', 'InterpretML', 'NetData', 'Efisiensi Energi']
tags_en: ['xAI', 'White-Box Model', 'EBM', 'InterpretML', 'NetData', 'Energy Efficiency']
stack: 'Python · InterpretML (EBM) · scikit-learn · pandas'
dataset: 'Tsinghua NetData (4G & 5G, terpisah per RAT)'
role_id: 'Solo researcher'
role_en: 'Solo researcher'
impact_id: 'Simulasi hemat RRU Rp 14,1 jt/2 hari (4G, skenario mid)'
impact_en: 'Simulated RRU saving Rp 14.1M/2 days (4G, mid scenario)'
cover:
  kind: bars
  title: 'MAE 5G (Watt)'
  items:
    - { label: 'Dummy', value: 60.8 }
    - { label: 'Linear', value: 45.4 }
    - { label: 'EBM', value: 37.6, hot: true }
---

Base station RAN tetap menyedot energi besar justru saat trafiknya nyaris nol. Di NetData, kuartil trafik terendah hanya membawa 0,43% trafik 4G tetapi 19,72% energi RRU; di 5G angkanya 0,25% trafik dan 15,73% energi. Pertanyaan praktisnya: sel mana yang layak masuk kandidat hemat, dan berani tidak kita menunjukkan *alasan* prediksinya ke engineer jaringan?

## Keputusan desain yang menentukan

Target dimodelkan **per sel (cell-level RRU)**, bukan per site. Energi BBU dikeluarkan dari target dan fitur: BBU adalah besaran per site yang berulang di setiap baris sel, jadi menambahkannya per baris akan double-counting pada site multi-sel. Kolom sleep/shutdown 5G juga dibuang - itu kebijakan yang sedang berjalan di slot yang sama, memakainya berarti membocorkan keputusan yang sedang dimodelkan.

Model utama adalah **Explainable Boosting Machine (EBM/GA²M)** - white-box: setiap prediksi adalah jumlah intercept (idle floor sel) + kontribusi per fitur + kontribusi per pasangan fitur, semuanya dalam Watt. Pembandingnya regresi linear/Ridge dan dummy-mean. Validasi memakai `GroupKFold` per Base Station ID, jadi skor berasal dari site yang belum pernah dilihat model. 4G dan 5G selalu dilatih dan dilaporkan terpisah - skala dan idle floor-nya berbeda jauh.

| RAT | Model | MAE | R² |
|---|---|---:|---:|
| 4G | Dummy (mean) | 42.415 | ~0.000 |
| 4G | Linear (E2) | 40.007 | 0.142 |
| 4G | **EBM (E2)** | **39.335** | **0.164** |
| 5G | Dummy (mean) | 60.762 | ~0.000 |
| 5G | Linear (E2) | 45.366 | 0.382 |
| 5G | **EBM (E1)** | **37.575** | **0.510** |

## Hasil yang dibaca dengan jujur

Di 5G, EBM jelas berguna: MAE 38% di bawah dummy dan 19% di bawah linear. Di 4G, EBM hanya menang tipis (7% di bawah dummy) - breakdown lokalnya menjelaskan kenapa: intercept 92,1 W mendominasi, semua kontribusi fitur hanya beberapa Watt. Sebaliknya 5G bergerak puluhan Watt di atas idle floor 138,1 W. Fitur rekayasa tambahan (indikator nol-traffic, traffic per user) hampir tidak mengubah MAE di kedua RAT, dan tuning E4 pada satu fold juga tidak menolong - ini batas informasi data, bukan batas tuning.

![5G EBM shape functions](./images/5g_shape_functions.png)

*Shape function 5G: kontribusi PRB naik curam lalu jenuh di sekitar +50 W; users menyusul hingga ±50 W. Grafik asosiasi historis, bukan hukum kausal.*

![5G EBM interactions](./images/5g_interactions.png)

*Heatmap interaksi 5G (6 pasangan teratas). Warna adalah Watt tambahan dari pasangan fitur, di luar efek masing-masing - PRB terutama berarti saat trafik/users juga tinggi.*

## Dari prediksi ke potensi penurunan cost

Prediksi dipakai secara agregat untuk mengestimasi kandidat low-power: skenario simulasi memakai fraksi hemat sleep 30/50/70% dari RRU terprediksi pada slot yang lolos filter beban. Skenario mid menghasilkan potensi hemat energi RRU **Rp 14.065.417 per 2 hari observasi di 4G** dan **Rp 7.811.977 di 5G** (tarif PLN B-3 Q4 2025). Tapi angka ini simulasi, bukan penghematan terukur - dan aritmetika konservatifnya (dikurangi revenue-at-risk batas atas) bahkan negatif di 5G pada skenario mid (−Rp 868 ribu; breakeven ≈56% fraksi sleep). NetData tidak punya data QoS maupun hasil counterfactual sleep, jadi klaim "sleep menghemat sekian secara aman" tidak bisa dan tidak dibuat.

## Keterbatasan

Data hanya 1 weekday + 1 weekend, dan timestamp hanya `HH:MM` - tidak ada generalisasi musiman atau fitur lag. Satuan energi di CSV tertulis `(W)` tetapi dokumentasi menyebut kWh; konversi ke uang menunggu konfirmasi pemilik data. Ada anomali ranking kandidat 5G (slot 04:00, PRB 0, prediksi ~284-291 W) yang harus diselidiki sebelum daftar per-sel dipakai operasional. Error per sel masih ~27% dari rata-rata target 5G, jadi prediksi mendukung perencanaan agregat - bukan janji hemat untuk satu sel tertentu.

Full code: [klik di sini](https://github.com/m-nanda/explainable-ran-energy-prediction)
