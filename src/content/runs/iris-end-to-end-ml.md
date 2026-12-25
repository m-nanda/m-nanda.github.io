---
title_id: 'End-to-End ML Iris: Pipeline Anti-Leakage sampai Microservices'
title_en: 'End-to-End Iris ML: From an Anti-Leakage Pipeline to Microservices'
excerpt_id: 'Pipeline klasifikasi Iris yang memisahkan data sebelum preprocessing untuk mencegah leakage, lalu men-deploy modelnya sebagai tiga microservice: auth JWT, ML-API, dan web app Streamlit.'
excerpt_en: 'An Iris classification pipeline that splits the data before preprocessing to prevent leakage, then deploys the model as three microservices: JWT auth, an ML API, and a Streamlit web app.'
category: ML-Ops
status: deployed
year: '2023'
metrics:
  - { k: 'Accuracy DTC', v: '100%' }
  - { k: 'Accuracy LR/SVC', v: '96,7%' }
tags: ['End-to-End ML', 'Anti-Leakage', 'Microservices', 'Flask', 'Streamlit']
stack: 'Python · scikit-learn · Flask · JWT · Streamlit · joblib'
dataset: 'UCI Iris (150 baris, 3 kelas, 4 fitur)'
role_id: 'Solo developer'
role_en: 'Solo developer'
impact_id: '3 service produksi: Auth (JWT) · ML-API · Web App'
impact_en: '3 production services: Auth (JWT) · ML API · Web App'
cover:
  kind: scatter
  x: 'sepal_area (cm2)'
  y: 'petal_area (cm2)'
  series:
    - label: 'Setosa'
      points: [[17.85,0.28],[14.26,0.3],[15.64,0.42],[15.19,0.15],[14.4,0.14],[25.08,0.6],[21.66,0.51],[18.87,0.6],[16.32,0.38],[18.2,0.3],[14.88,0.32],[23.1,0.28],[19.25,0.26],[17.34,0.3],[14.08,0.26],[14.4,0.42],[19.61,0.3]]
    - label: 'Versicolour'
      points: [[22.4,6.58],[12.65,5.2],[20.79,7.52],[14.04,5.46],[13.2,4.0],[20.77,6.16],[13.64,6.75],[17.08,5.2],[18.56,5.59],[20.1,8.5],[13.2,4.18],[16.2,8.16],[20.77,7.05],[13.75,5.2],[15.08,4.8],[17.1,5.04],[12.75,3.3]]
    - label: 'Virginica'
      points: [[20.79,15.0],[18.27,10.08],[12.25,7.65],[25.92,15.25],[20.4,11.55],[20.48,12.19],[20.02,15.87],[15.68,9.8],[22.11,11.97],[18.3,8.82],[20.72,11.59],[17.64,7.65],[21.42,13.44],[21.39,11.34],[15.66,9.69],[20.1,11.96],[21.08,12.42]]
---

Sebagian besar proyek ML berhenti di notebook. Proyek ini sengaja dibuat end-to-end: dari data mentah sampai model yang bisa dipanggil web app, dengan satu prinsip yang dijaga sejak baris pertama pipeline - **tidak ada informasi dari data validasi yang bocor ke training**.

Fokusnya bukan menaklukkan dataset Iris (150 baris, tiga kelas bunga, empat fitur morfologi). Iris dipilih justru karena sederhana, supaya perhatian bisa tertuju ke dua hal yang biasanya terlewat: cara pipeline disusun agar tidak leakage, dan cara model di-deploy sebagai service.

## Keputusan desain yang menentukan: split dulu, baru preprocessing

Urutan di `prepare_data()` adalah inti proyeknya:

1. Encode label kelas
2. **Split train/validasi 80/20 secara stratified** (seed `949672`) - hanya di tahap ini data dipisahkan
3. Feature engineering di train: dua fitur area, `sepal_area = sepal_length × sepal_width` dan `petal_area = petal_length × petal_width` - fitur mentahnya dibuang
4. Scaling: `StandardScaler` hanya di-*fit* ke data train, lalu dipakai mentransformasi validasi

Karena split terjadi sebelum feature engineering dan scaling, statistik validasi tidak pernah ikut membentuk transformasi training. Info dari scaler dan label encoder disimpan ke `pipeline.bin` (via joblib) dan dipakai ulang persis sama di production.

## Tiga model dibandingkan, bukan dipilih diam-diam

| Model | Accuracy | Precision (macro) | Recall (macro) | F1 (macro) |
|---|---:|---:|---:|---:|
| Logistic Regression | 96,7% | 97,0% | 96,7% | 96,7% |
| **Decision Tree** | **100%** | **100%** | **100%** | **100%** |
| SVC (probabilitas) | 96,7% | 97,0% | 96,7% | 96,7% |

Validasi memakai 30 baris unseen (10 per kelas). Satu-satunya kesalahan LR dan SVC sama: satu Iris Virginica terprediksi Versicolour - terlihat jelas di confusion matrix report otomatisnya.

![Report metrik pipeline Iris 2023](./images/iris_metrics_result.png)

*Report otomatis run 25 Mei 2023: perbandingan distribusi train vs validasi, metrik ketiga model, dan confusion matrix. Sumber: folder `result/` repo End-to-End-ML.*

## Dari `pipeline.bin` ke tiga microservice

Production-nya dibagi tiga service yang berkomunikasi lewat HTTP:

- **Auth Service** (`auth.py`, Flask + JWT) - endpoint `POST /auth/login` menerbitkan access token, `GET /auth/validate/<token>` memvalidasinya. Kredensial disimpan di `.env`, bukan di kode.
- **ML-API** (`api.py`, Flask) - `POST /v1/predict/realtime/<4 fitur>` untuk input custom dan `POST /v1/predict/by_index/<index>` untuk baris dari dataset. Token divalidasi dulu, pipeline dimuat dari `pipeline.bin`, lalu ketiga model memprediksi sekaligus dengan probabilitasnya.
- **Web App** (`web_app.py`, Streamlit) - halaman login yang mengambil token dari Auth Service, lalu halaman utama dengan dua tab: prediksi input custom dan prediksi data existing berdasarkan index dataset.

Pipeline development-nya sendiri selesai dalam sekitar 4 detik (termasuk unduh data dari UCI) dan menghasilkan report Excel + PNG secara otomatis - pola yang sama dipakai untuk run berikutnya.

## Keterbatasan

Iris terlalu kecil dan terlalu bersih untuk menyimpulkan apa pun soal generalisasi: 30 baris validasi memberi resolusi metrik kasar (satu baris salah = 3,3 poin persentase), dan selisih 100% vs 96,7% berarti *satu* baris. Validasi satu kali split ini belum punya monitoring drift, retraining terjadwal, atau uji beban - ia membuktikan jalur pipeline-to-production bekerja, bukan bahwa model siap untuk data dunia nyata.

Full code-nya bisa kamu cek di sini: [klik di sini](https://github.com/m-nanda/End-to-End-ML)
