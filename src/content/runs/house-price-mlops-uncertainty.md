---
title_id: 'Dari Harga Rumah ke Keputusan: MLOps Sadar-Uncertainty di Atas Boston Housing'
title_en: 'From House Prices to Decisions: Uncertainty-Aware MLOps on Boston Housing'
excerpt_id: 'Satu proyek prediksi harga rumah dalam empat repo: data berversi, modelling dengan interval kuantil, deployment FastAPI/Docker, lalu monitoring ketidakpastian prediksi di DynamoDB dan Streamlit.'
excerpt_en: 'One house-price prediction project across four repos: versioned data, modelling with quantile intervals, FastAPI/Docker deployment, then prediction-uncertainty monitoring on DynamoDB and Streamlit.'
category: ML-Ops
status: deployed
year: '2024'
period: 'Jun-Agu 2024'
tags: ['MLOps', 'Uncertainty', 'Quantile Regression', 'FastAPI', 'Monitoring']
stack: 'Python · scikit-learn · Neptune · FastAPI · Docker · AWS DynamoDB · Streamlit'
dataset: 'Boston Housing via repo data v1.0.0 (506 tract, 13 fitur + MEDV)'
role_id: 'Solo developer'
role_en: 'Solo developer'
impact_id: 'Setiap prediksi ditandai certain/uncertain dari interval kuantil, lalu terpantau di dashboard'
impact_en: 'Every prediction is flagged certain/uncertain from its quantile interval, then tracked on a dashboard'
cover:
  kind: interval
  title: 'Interval prediksi (Linear + QR, $000)'
  threshold: 15
  rows:
    - { label: '#1', lo: 23.8, mid: 34.7, hi: 43.4 }
    - { label: '#2', lo: 2.4, mid: 5.8, hi: 13.4 }
    - { label: '#3', lo: 22.5, mid: 28.0, hi: 33.3 }
    - { label: '#4', lo: 15.5, mid: 18.4, hi: 25.6 }
    - { label: '#5', lo: 21.5, mid: 25.6, hi: 29.7 }
    - { label: '#6', lo: 14.5, mid: 21.7, hi: 29.0 }
    - { label: '#7', lo: 9.8, mid: 15.8, hi: 23.9 }
    - { label: '#8', lo: 30.0, mid: 38.9, hi: 45.5 }
    - { label: '#9', lo: 20.6, mid: 24.2, hi: 29.5 }
    - { label: '#10', lo: 24.3, mid: 33.3, hi: 47.5 }
---

Prediksi titik (*point prediction*) punya kelemahan yang jarang dibicarakan: ia menjawab "berapa?" tanpa pernah menjawab "seberapa yakin?". Proyek ini dibangun di sekitar pertanyaan kedua itu. Modelnya memprediksi harga rumah **sekaligus intervalnya**, dan keputusan operasionalnya sederhana: prediksi yang jatuh di dalam interval dan intervalnya tidak terlalu lebar ditandai *certain*, sisanya *uncertain*. Semuanya lalu terpantau, bukan dibiarkan.

Proyeknya satu, tetapi hidup di empat repo GitLab yang dikerjakan berurutan selama Jun-Agu 2024: data → modelling → deployment → monitoring.

## 1. Data yang berversi (v1.0.0)

Repo data adalah fondasi semua tahap berikutnya, dan ia dirilis sebagai versi (tag `1.0.0`). Repo lain mengonsumsi data *versi itu*, bukan CSV yang berubah diam-diam. Alurnya: fetch CSV dari `DATA_SOURCE`, validasi setiap baris terhadap skema Pydantic (baris yang gagal dibuang), split train/test 80/20 (404/102 baris dari total 506), lalu scaling `StandardScaler` yang hanya di-fit di data train dan hanya untuk fitur float. Targetnya `MEDV`, yaitu median nilai rumah (`$000`) dari 13 fitur Boston SMSA tahun 1970.

Repo data: [klik di sini](https://gitlab.com/m-nanda/house-price)

## 2. Modelling: regressor utama + regressor interval

Modelling-nya sengaja dipisah jadi dua peran:

- **Main regressor** memprediksi satu angka harga. Empat kandidat dibandingkan lewat konfigurasi YAML: Linear Regression (baseline), Ridge, Huber (robust terhadap outlier), dan Random Forest (500 tree, `criterion=absolute_error`).
- **Secondary regressor** memprediksi interval, bukan titik: estimator bawah dan atas dari Quantile Regression (kuantil 0.1/0.9) dan Gradient Boosting dengan `loss=quantile`. Interval ini yang kemudian dipakai menilai *pinball loss*: metrik kualitas kuantil, bukan metrik titik.

Semua eksperimen, hiperparameter, dan artefak model (`*_v1.0.0.bin`) dilacak di Neptune.ai; deployment menarik model dari sana, bukan dari file lokal.

Repo modelling: [klik di sini](https://gitlab.com/m-nanda/house-price-modelling)

## 3. Deployment: FastAPI, Docker, dan flag uncertain

Service deployment (FastAPI) memuat main regressor, kedua estimator interval, dan preprocessor dari Neptune, lalu mengekspos `POST /predict/` yang menerima 13 fitur sebagai JSON. Di sinilah interval berubah jadi keputusan:

> Prediksi **certain** hanya jika titik prediksi berada di dalam interval **dan** lebar interval tidak melewati `WIDE_THRESHOLD`. Gagal salah satu → **uncertain**.

Aplikasi dikemas dalam Docker (`docker build`/`docker run`, port 8000), dan ada branch `aws` untuk deployment cloud-nya. Repo ini juga yang menulis setiap hasil prediksi beserta status uncertain-nya ke DynamoDB.

Repo deployment: [klik di sini](https://gitlab.com/m-nanda/house-price-deployment) (branch AWS: [klik di sini](https://gitlab.com/m-nanda/house-price-deployment/-/tree/aws?ref_type=heads))

## 4. Monitoring: ketidakpastian yang terlihat

Repo terakhir adalah dashboard Streamlit di atas DynamoDB. Karena setiap panggilan API terekam, dashboard bisa menampilkan overview prediksi, agregasi per jam/hari/bulan/tahun, perubahan lebar interval, dan contoh prediksi yang jatuh di luar intervalnya.

![Dashboard monitoring ketidakpastian prediksi](./images/houseprice_dashboard_overview.png)

*Dashboard monitoring: ringkasan prediksi dan status uncertain dari DynamoDB.*

![Contoh prediksi uncertain: di luar interval](./images/houseprice_dashboard_uncertain.png)

*Contoh kasus uncertain: lebar interval berubah dan titik prediksi berada di luar intervalnya. Inilah sinyal yang tidak pernah diberikan prediksi titik biasa.*

Repo monitoring: [klik di sini](https://gitlab.com/m-nanda/house-price-monitoring)

## Keterbatasan

Dataset Boston Housing adalah kendaraan pipeline, bukan dasar kesimpulan: hanya 506 observasi dari SMSA Boston tahun 1970, sudah lama *deprecated* di scikit-learn karena asal-usul dan bias historisnya, dan tidak layak digeneralisasi ke pasar properti mana pun hari ini. README repo modelling hanya mendefinisikan metrik (MAE, MSE, RMSE, pinball loss) tanpa angka hasil; angka aslinya tersimpan di Neptune yang membutuhkan token, jadi run ini memang tidak mencantumkan skor performa. Monitoring juga mensyaratkan deployment AWS dan minimal satu dataset prediksi yang sudah terekam untuk ditampilkan.

## Empat repo, satu lifecycle

- **Data**: fetch, validasi Pydantic, split, scaler, rilis v1.0.0: [klik di sini](https://gitlab.com/m-nanda/house-price)
- **Modelling**: main + interval regressor lewat konfigurasi YAML dan Neptune: [klik di sini](https://gitlab.com/m-nanda/house-price-modelling)
- **Deployment**: FastAPI + Docker dengan deteksi uncertain: [klik di sini](https://gitlab.com/m-nanda/house-price-deployment) (versi AWS: [klik di sini](https://gitlab.com/m-nanda/house-price-deployment/-/tree/aws?ref_type=heads))
- **Monitoring**: dashboard Streamlit di atas DynamoDB: [klik di sini](https://gitlab.com/m-nanda/house-price-monitoring)
