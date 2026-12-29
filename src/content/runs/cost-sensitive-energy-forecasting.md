---
title_id: 'Dari Prediksi Titik ke Alarm Berbiaya: TCN Multi-Quantile untuk Beban Puncak Pabrik Baja'
title_en: 'From Point Forecasts to Cost-Aware Alarms: Multi-Quantile TCN for Steel Plant Peak Load'
excerpt_id: 'TCN multi-quantile yang memakai kuantil P90 sebagai alarm puncak: recall 86,4% dan biaya simulasi turun 85,6% terhadap tanpa alarm, tetapi TCN Huber yang di-tuning F2 hampir menyamai hasilnya. Keduanya dibaca sebagai simulasi, bukan penghematan terukur.'
excerpt_en: 'A multi-quantile TCN that uses the P90 quantile as its peak alarm: 86.4% recall and 85.6% simulated cost reduction versus no alarm, while an F2-tuned Huber TCN nearly matches it. Both are read as simulations, not measured savings.'
category: Forecasting
status: experiment
year: '2026'
metrics:
  - { k: 'Hemat simulasi', v: '85,6%' }
  - { k: 'Recall puncak P90', v: '86,4%' }
tags: ['TCN', 'Quantile Regression', 'Cost-Sensitive', 'Early Warning', 'Energi Industri']
tags_en: ['TCN', 'Quantile Regression', 'Cost-Sensitive', 'Early Warning', 'Industrial Energy']
stack: 'Python · PyTorch (TCN) · scikit-learn · pandas · statsmodels'
dataset: 'UCI Steel Industry (DAEWOO Steel Co. Ltd 2018, 35.040 baris, interval 15 menit)'
role_id: 'Solo researcher'
role_en: 'Solo researcher'
impact_id: 'Simulasi biaya h=4: Rp12,5 jt vs Rp86,6 jt tanpa alarm selama 30,96 hari test'
impact_en: 'Simulated h=4 cost: Rp12.5M vs Rp86.6M with no alarm over 30.96 test days'
cover:
  kind: bars
  title: 'Total biaya simulasi h=4 (Rp jt)'
  items:
    - { label: 'Never Alarm', value: 86.6 }
    - { label: 'Huber Raw', value: 23.0 }
    - { label: 'Huber F2', value: 12.5 }
    - { label: 'MQ P90', value: 12.5, hot: true }
---

Prediksi titik yang bagus secara rata-rata bisa tetap buruk secara operasional. Pada data DAEWOO Steel Co. Ltd (UCI Steel Industry, 2018, 35.040 baris per 15 menit), beban rata-rata hanya 27,39 kWh, tetapi P90 mencapai 78,08 kWh, P95 99,04 kWh, dan maksimum 157,18 kWh. Puncak-puncak langka inilah yang memicu biaya demand dan mengganggu operasi, sementara loss simetris seperti MSE atau Huber menarik prediksi ke tengah distribusi. Beban weekday juga 2,87x weekend (33,62 vs 11,73 kWh), dan 45,41% baris berada di bawah power factor 85%. Pertanyaannya bukan "berapa beban rata-rata besok?", melainkan "kapan kita harus menyalakan alarm cukup awal untuk bertindak?".

![Distribusi Usage_kWh yang miring ke kanan](./images/steel_peak_distribution.png)

*Distribusi Usage_kWh sangat miring ke kanan: mayoritas waktu pabrik berbeban rendah, ekor kanannya yang mahal. Inilah alasan loss simetris tidak cukup dan kuantil atas lebih relevan daripada titik.*

## Keputusan desain yang menentukan

Model memprediksi **dua variabel sekaligus untuk 16 langkah ke depan (4 jam)**: beban aktif `Usage_kWh` dan energi reaktif lagging `Lagging_Current_Reactive.Power_kVarh`. Keduanya dibutuhkan karena aturan biayanya berbeda: puncak dibaca dari kWh, kelebihan daya reaktif dibaca dari rasio `kVArh > 0,62 x kWh`, dengan pemisahan mode operasi idle (di bawah 10 kWh) dan mode operasi aktif supaya kompensasi tidak berlebihan saat pabrik nyaris mati.

Jendela historisnya **288 langkah (3 hari)**, karena transisi weekend ke weekday sangat tajam; receptive field encoder TCN sebesar 509 langkah mencakup seluruh jendela. Fitur masa lalu ada 11 (6 variabel kelistrikan kontinu, ordinal Load_Type, 4 fitur kalender siklikal). Fitur masa depan yang diketahui hanya 4 fitur kalender siklikal yang sama, jadi tidak ada kebocoran dari variabel masa depan.

Pembagian data memakai **blok tengah di setiap kuartal** untuk validation dan test (masing-masing 1.046 baris per kuartal, total 2.972 window), dengan jeda 304 langkah (sekitar 3,17 hari) antarblok. Scaler hanya di-fit di data train (19.688 window). Evaluasi regresi memakai seluruh 16 horizon (47.552 prediksi), sedangkan simulasi biaya memakai satu horizon operasional, h=4 (60 menit ke depan, 2.972 timestamp unik, sekitar 30,96 hari).

## Dua model, backbone kausal yang sama

| Model | Loss | Keluaran | Best epoch | Val loss |
|---|---|---|---:|---:|
| TCN Huber | Huber | Satu titik per target | 27 | 0,13782 |
| TCN Multi-Quantile | Pinball | P10, P50, P80, P85, P90, P95 per target | 14 | 0,10334 |

Dua val loss itu tidak bisa dibandingkan langsung sebagai bukti model mana lebih baik, karena satuannya adalah loss yang berbeda (Huber untuk titik, pinball untuk kuantil). Perbandingan yang adil ada di tabel hasil di bawah. Aturan alarm dipilih di validation set dengan F2 (recall diberi bobot lebih dari presisi, karena puncak yang terlewat lebih mahal daripada alarm palsu): Huber memilih ambang 39,5 kWh (F2 validasi 0,637), Multi-Quantile memilih kuantil P90 sebagai sinyal puncak (F2 validasi 0,649), dengan P50 dipakai untuk pengecekan rasio kVArh.

## Hasil yang dibaca dengan jujur

| Model | MAE kWh | RMSE kWh | Presisi | Recall | F2 |
|---|---:|---:|---:|---:|---:|
| Seasonal Naive | 16,868 | 29,866 | 0,354 | 0,378 | 0,373 |
| TCN Huber (raw) | 9,871 | 17,540 | 0,708 | 0,495 | 0,527 |
| TCN Huber (F2-tuned) | 9,871 | 17,540 | 0,317 | 0,882 | 0,651 |
| TCN Multi-Quantile (P50 + P90) | 9,855 | 18,113 | 0,348 | 0,864 | 0,666 |

Bacaan yang benar bukan "Multi-Quantile adalah peramal yang lebih akurat". MAE titiknya seri dengan Huber, dan RMSE-nya lebih buruk. Keunggulannya ada di operating point alarm: P90 menangkap 86,4% puncak berbanding 49,5% pada Huber raw dan 37,8% pada seasonal naive. Namun Huber yang ambangnya digeser di validation set menangkap 88,2% puncak, sedikit lebih banyak, dengan presisi sedikit lebih rendah. Untuk target kedua, gambarnya juga tidak lebih baik: recall alarm kVArh pada mode operasi aktif turun ke 0,443 (Huber 0,491), sedangkan mode operasi idle nyaris sama (0,957 vs 0,945).

![Rentang P10-P90 di sekitar puncak tertinggi test set](./images/steel_peak_interval.png)

*Rentang P10-P90 TCN Multi-Quantile pada horizon h=4 di sekitar puncak tertinggi test set. Garis P90 menembus ambang 78,08 kWh lebih awal daripada median P50. Pita ini menunjukkan ketidakpastian, bukan interval terkalibrasi yang terjamin.*

## Dari prediksi ke simulasi biaya

Simulasi biaya h=4 memakai skenario Moderat dari `COST_MOD`: tarif energi WBP PLN industri I-3/TM Rp1.553,67/kWh dan tarif kelebihan energi reaktif Rp1.114,74/kVArh sebagai benchmark, ditambah asumsi operasional untuk biaya missed event dan false alarm.

| Strategi alarm | Total biaya simulasi (30,96 hari) |
|---|---:|
| Never Alarm (tanpa model) | Rp86.648.135 |
| Seasonal Naive | Rp38.670.523 |
| TCN Huber (raw) | Rp23.010.116 |
| TCN Huber (F2-tuned) | Rp12.519.887 |
| TCN Multi-Quantile (P50 + Peak P90) | Rp12.473.736 |

Multi-Quantile adalah yang termurah, tetapi hanya 0,4% di bawah Huber F2-tuned, dan keduanya sama-sama 85,6% di bawah skenario tanpa alarm. Keuntungan praktis Multi-Quantile yang masih nyata adalah beban alarmnya lebih ringan pada h=4: 18,1 false alarm puncak per hari berbanding 23,4 per hari untuk Huber F2. Angka Rp12,5 jt itu total simulasi selama periode test, bukan tagihan dan bukan penghematan terukur.

![Komponen simulasi biaya h=4 per model](./images/steel_cost_components.png)

*Komponen biaya simulasi h=4. Pada Multi-Quantile, biaya terbesar tersisa justru false alarm puncak (Rp5.610.000), bukan puncak yang terlewat (Rp6.233.155). Trade-off inilah yang dibeli oleh recall tinggi.*

## Keterbatasan

Ambang puncak 78,08 kWh adalah P90 dari **seluruh dataset**, bukan batas kontrak yang terverifikasi. Notebook sumber sendiri menyatakan angka ini harus dihitung ulang hanya dari data train dan eksperimen dijalankan kembali bila ambang itu bukan batas eksternal, jadi seluruh metrik alarm di artikel ini bersyarat pada ambang tersebut. Biaya Rupiah adalah asumsi simulasi: tarif PLN dipakai sebagai benchmark Indonesia untuk data pabrik Korea 2018, sebagian komponen (missed event, false alarm, overcompensation idle) adalah asumsi operasional, dan simulasinya tidak memodelkan demand charge dari daya maksimum bulanan maupun variasi tarif WBP/LWBP per timestamp. Alarm dipilih dengan F2, bukan optimasi biaya langsung. Setiap model hanya dilatih sekali dengan seed 42, jadi belum ada ukuran variasi antar-seed. Pita kuantil belum dibuktikan terkalibrasi. Terakhir, horizon h=4 berarti alarm tersedia 60 menit sebelum kejadian secara konstruksi; tidak ada validasi operasional bahwa operator benar-benar merespons dalam jendela itu. Proyek ini adalah eksperimen notebook, belum ada serving atau integrasi ke sistem pabrik mana pun.

Full code: [klik di sini](https://github.com/m-nanda/cost-sensitive-energy-forecasting)
