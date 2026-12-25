---
title_id: 'Satu Model, Empat Perangkat: Apakah YOLO26 Memiliki Performa yang Sama di Mana Saja?'
title_en: 'One Model, Four Devices: Does YOLO26 Perform the Same Everywhere?'
excerpt_id: 'Eksperimen membandingkan performa inferensi YOLO26 pada empat lingkungan komputasi. Mengapa model dan format yang sama bisa menghasilkan kecepatan berbeda di setiap perangkat?'
excerpt_en: 'An experiment comparing YOLO26 inference performance across four computing environments. Why can the same model and format deliver different speeds on different devices?'
type: eksperimen
date: 2026-12-14
read: 12
tags: ['Computer Vision', 'YOLO26', 'Model Deployment', 'Inference Benchmark', 'ONNX', 'OpenVINO']
lang: id
---

# Satu Model, Empat Perangkat: Apakah YOLO26 Memiliki Performa yang Sama di Mana Saja?

Dalam membangun aplikasi Computer Vision, memilih model dengan akurasi yang baik bukan satu-satunya hal yang perlu diperhatikan.

Bayangkan kita memiliki sistem pemantauan CCTV yang menggunakan YOLO26 untuk mendeteksi kendaraan. Model tersebut sudah berjalan dengan baik di laptop pengembangan. Namun, ketika dipindahkan ke komputer lain, cloud server, atau di edge device, proses deteksinya justru menjadi jauh lebih lambat.

Padahal, model yang digunakan sama. Bobot modelnya juga sama.

Mengapa hal ini bisa terjadi?

Salah satu penyebabnya adalah setiap perangkat memiliki karakteristik hardware dan dukungan software yang berbeda. Format model yang berjalan cepat di satu perangkat belum tentu memberikan hasil yang sama di perangkat lainnya.

Eksperimen ini mencoba menjawab satu pertanyaan sederhana:

**Apakah ada satu format model yang selalu memberikan performa terbaik, terlepas dari perangkat yang digunakan?**

Untuk menjawabnya, saya menguji YOLO26 pada empat lingkungan komputasi dengan kombinasi CPU, GPU, dan runtime yang berbeda.

## 1. Mengenal Masalah: Model yang Sama Belum Tentu Sama Cepatnya

Setelah model Machine Learning selesai dilatih, model tersebut biasanya perlu disiapkan agar dapat dijalankan pada lingkungan deployment.

Proses ini dikenal sebagai model export. Model yang awalnya dikembangkan menggunakan PyTorch, misalnya, dapat diekspor ke format ONNX atau OpenVINO.

Beberapa format dan teknologi yang dibandingkan dalam eksperimen ini adalah:

- **PyTorch (.pt):** format model native yang digunakan selama pengembangan.
- **ONNX Runtime:** teknologi untuk menjalankan model ONNX pada berbagai jenis perangkat.
- **OpenVINO FP32:** format dan runtime dari Intel untuk menjalankan model dengan representasi angka presisi 32-bit.
- **OpenVINO INT8:** versi model yang menggunakan representasi angka 8-bit untuk mengurangi kebutuhan komputasi dan berpotensi mempercepat inferensi.

INT8 dibuat melalui proses yang disebut *Post-Training Quantization* (PTQ). Sederhananya, proses ini mengubah representasi angka pada model agar lebih ringan tanpa perlu melatih ulang model dari awal.

Secara teori, model INT8 dapat berjalan lebih cepat dan menggunakan resource lebih sedikit. Namun, hasil akhirnya tetap bergantung pada kemampuan hardware dan software dalam menjalankan operasi tersebut.

Di sinilah eksperimen ini dimulai.

## 2. Desain Eksperimen

Saya menggunakan YOLO26 dengan tiga ukuran model:

- YOLO26n (Nano): model paling ringan.
- YOLO26s (Small): model berukuran kecil.
- YOLO26m (Medium): model dengan kapasitas komputasi lebih besar.

Ketiga model menggunakan bobot pretrained COCO dengan 80 kelas objek.

Seluruh model diekspor menggunakan proses yang sama. Khusus untuk INT8, proses kalibrasi juga dilakukan satu kali menggunakan dataset COCO128. Artefak hasil ekspor kemudian digunakan pada seluruh perangkat pengujian.

Dengan cara ini, perbedaan hasil tidak berasal dari penggunaan bobot atau proses kalibrasi yang berbeda.

### Perangkat yang digunakan

Pengujian dilakukan pada empat lingkungan komputasi:

| Perangkat | Spesifikasi utama | Akselerator |
|---|---|---|
| Laptop lokal | Intel Core i7-12700H | Intel Integrated GPU |
| Google Colab GPU | Xeon, 2 vCPU | NVIDIA Tesla T4 |
| Google Colab CPU | Xeon, 2 vCPU | CPU saja untuk pengujian ONNX |
| Cloud Server | ARM Neoverse-N3, 6 core | CPU |

Setiap perangkat menggunakan runtime yang sesuai dengan konfigurasi pengujiannya, seperti PyTorch, ONNX Runtime, dan OpenVINO.

### Bagaimana performa diukur?

Pengujian menggunakan satu video CCTV berdurasi 60 detik dengan resolusi 2560 × 1440 dan frame rate 30 FPS.

Seluruh konfigurasi menggunakan parameter inferensi yang sama:
- Input model: 640 × 640.
- Confidence threshold: 0,25.
- Warmup: 10 frame.
- Durasi pengujian: 60 detik untuk setiap konfigurasi.

Metrik utama yang digunakan adalah **latency**, yaitu waktu yang dibutuhkan untuk memproses satu frame.

Ada dua angka yang diperhatikan:

- **p50:** waktu pemrosesan yang berada di tengah distribusi pengukuran. Angka ini menggambarkan performa tipikal.
- **p95:** batas waktu yang mencakup sekitar 95% hasil pengukuran. Angka ini membantu melihat apakah proses deteksi terkadang mengalami keterlambatan.

Sebagai acuan, video CCTV 30 FPS memiliki waktu sekitar 33,3 milidetik untuk setiap frame. Artinya, agar pemrosesan dapat mengikuti kecepatan video, sistem idealnya mampu memproses satu frame dalam waktu tersebut.

## 3. Hasil Eksperimen

### 3.1 Tidak Ada Satu Format yang Selalu Paling Cepat

Hasil pengujian menunjukkan bahwa format model terbaik berbeda-beda pada setiap perangkat.

Berikut hasil latency YOLO26n. Angka menggunakan p50 dalam milidetik.

![Latency ladder: p50 (titik) dan ekor p95 (garis) per host dan backend](images/L1_latency_ladder_id.png)

| Perangkat | PyTorch | ONNX | OpenVINO FP32 | OpenVINO INT8 |
|---|---:|---:|---:|---:|
| Laptop | 37,9 | 34,3 | 16,8 | **16,0** |
| Colab + T4 | 41,1 | **20,4** | 54,0* | 45,7* |
| Cloud Server ARM | 62,9 | **41,7** | 557 | 4.460 |
| Colab CPU-only | 41,3** | 217 | 59,8* | **51,6*** |

*Keterangan:*
- Angka yang dicetak tebal menunjukkan hasil tercepat pada konfigurasi yang dapat dibandingkan.
- \* Perangkat eksekusi OpenVINO pada Colab belum terverifikasi.
- \** Pengujian PyTorch pada Colab CPU ternyata menggunakan GPU, sehingga tidak dapat dijadikan pembanding CPU.

Ada beberapa temuan menarik.

**Pertama, OpenVINO INT8 menjadi yang tercepat pada laptop.**

Dengan latency 16 ms, model dapat memproses satu frame lebih cepat dibandingkan format lainnya. Hasil ini cukup baik untuk kebutuhan pemrosesan video 30 FPS.

**Kedua, ONNX menjadi pilihan tercepat pada Colab dengan NVIDIA T4.**

Latency-nya mencapai 20,4 ms. Menariknya, hasil OpenVINO pada lingkungan ini justru lebih lambat, meskipun model yang digunakan sama.

**Ketiga, hasil pada Cloud Server ARM sangat berbeda.**

OpenVINO INT8 membutuhkan sekitar 4.460 ms untuk memproses satu frame, sedangkan ONNX hanya membutuhkan 41,7 ms.

Artinya, artefak INT8 yang sama dapat memiliki perbedaan latency sekitar **278 kali lipat** antara laptop dan cloud server.

Temuan ini menunjukkan bahwa keberhasilan menjalankan model pada suatu perangkat tidak otomatis berarti model tersebut akan memiliki kecepatan yang sama pada perangkat lain.

### 3.2 Apakah Semua Perangkat Mampu Memproses Video 30 FPS?

Mengetahui model mana yang paling cepat belum cukup. Kita juga perlu melihat apakah kecepatannya memenuhi kebutuhan aplikasi.

Untuk video 30 FPS, satu frame harus diproses dalam waktu sekitar 33,3 ms.

Berdasarkan konfigurasi terbaik yang valid pada masing-masing perangkat:

| Perangkat | Model | Latency | Gambaran performa |
|---|---|---:|---|
| Laptop | YOLO26n | 16,0 ms | Memenuhi |
| Laptop | YOLO26s | 21,4 ms | Memenuhi |
| Laptop | YOLO26m | 33,9 ms | Mendekati batas |
| Colab + T4 | YOLO26n | 20,4 ms | Memenuhi |
| Colab + T4 | YOLO26s | 21,5 ms | Memenuhi |
| Colab + T4 | YOLO26m | 31,2 ms | Memenuhi |
| Cloud Server | YOLO26n | 41,7 ms | Tidak memenuhi |
| Colab CPU-only | YOLO26n | 51,6 ms | Tidak memenuhi |

Hasilnya memperlihatkan bahwa kemampuan menjalankan model secara real-time tidak hanya ditentukan oleh ukuran model.

Laptop dengan Intel Integrated GPU ternyata mampu menjalankan YOLO26n dan YOLO26s dengan cukup cepat. Sementara itu, cloud server yang memiliki enam core CPU belum mampu memenuhi target 30 FPS menggunakan konfigurasi terbaiknya.

Dengan kata lain, perangkat dengan spesifikasi yang terlihat lebih tinggi belum tentu memberikan performa inferensi yang lebih baik untuk workload tertentu.

### 3.3 Model Lebih Besar, Seberapa Besar Tambahan Beban Komputasinya?

YOLO26 menyediakan beberapa ukuran model. Umumnya, model yang lebih besar memiliki kapasitas untuk menangani tugas deteksi dengan lebih baik, tetapi membutuhkan komputasi lebih banyak.

Pertanyaannya, apakah kenaikan waktu pemrosesan selalu sebanding dengan kenaikan ukuran model?

Berikut perbandingan latency YOLO26n dan YOLO26m pada beberapa konfigurasi terbaik:

| Perangkat dan format | YOLO26n | YOLO26m | Kenaikan |
|---|---:|---:|---:|
| T4 - ONNX | 20,4 ms | 31,2 ms | 1,5× |
| Laptop - OpenVINO INT8 | 16,0 ms | 33,9 ms | 2,1× |
| Cloud Server - ONNX | 41,7 ms | 351,3 ms | 8,4× |
| Laptop - ONNX CPU | 34,3 ms | 281,9 ms | 8,2× |

Terlihat bahwa kenaikan latency tidak selalu sama.

Pada NVIDIA T4, perpindahan dari model Nano ke Medium hanya meningkatkan latency sekitar 1,5 kali. Pada Cloud Server ARM, kenaikannya mencapai sekitar 8,4 kali.

Hal ini memperlihatkan bahwa perangkat dengan akselerator yang sesuai dapat menangani peningkatan ukuran model dengan lebih efisien.

Dari sisi deployment, ini penting karena kita tidak selalu harus memilih model terkecil. Pada perangkat yang tepat, model yang lebih besar mungkin masih dapat dijalankan dengan performa yang memenuhi kebutuhan aplikasi.

### 3.4 INT8 Tidak Selalu Lebih Cepat

Salah satu alasan menggunakan INT8 adalah untuk mengurangi beban komputasi.

Namun, eksperimen ini menunjukkan bahwa INT8 tidak selalu memberikan peningkatan performa.

Pada laptop, OpenVINO INT8 memberikan peningkatan kecepatan dibandingkan FP32:
- YOLO26n: sekitar 1,05 kali.
- YOLO26s: sekitar 1,21 kali.
- YOLO26m: sekitar 1,58 kali.

Pada Cloud Server ARM, hasilnya justru berbalik. INT8 jauh lebih lambat dibandingkan FP32, bahkan YOLO26m tidak berhasil memproses satu frame pun dalam durasi pengujian 60 detik.

Mengapa bisa demikian?

Karena perubahan format angka saja tidak cukup untuk menjamin peningkatan kecepatan.

Runtime yang digunakan juga harus memiliki implementasi komputasi yang optimal untuk arsitektur CPU atau GPU tersebut.

Dengan kata lain, sebuah perangkat mungkin sudah mendukung instruksi INT8 secara hardware, tetapi software yang menjalankan model belum tentu mampu memanfaatkan kemampuan tersebut secara efisien.

Ini menjadi salah satu alasan mengapa optimasi model perlu diuji langsung pada perangkat tujuan.

### 3.5 Bagaimana Jika Sistem Menggunakan Banyak Kamera?

Pengujian sebelumnya hanya menggunakan satu aliran video. Namun, dalam aplikasi nyata seperti CCTV analytics, satu server bisa menerima beberapa kamera sekaligus.

Karena itu, saya juga melakukan pengujian menggunakan empat proses inferensi secara bersamaan. Setiap proses memiliki decoder dan model masing-masing.

Hasilnya menunjukkan peningkatan latency yang cukup besar.

![Inflasi latency single-cam vs 4 kamera](images/L3_kontensi_multicam_id.png)

| Perangkat | Latency 1 kamera | Latency 4 kamera | Kenaikan |
|---|---:|---:|---:|
| Laptop | 16,0 ms | 48,7-105,2 ms | 3,0-6,6× |
| Colab + T4 | 20,4 ms | 74-77 ms | 3,6-3,7× |
| Cloud Server | 41,7 ms | 103-195 ms | 2,5-4,7× |
| Colab CPU-only | 51,6 ms | ~750 ms | 14,5×* |

\* Hasil Colab CPU-only terkonfound oleh masalah pemilihan perangkat pada pengujian sebelumnya, sehingga tidak valid sebagai perbandingan CPU yang setara.

Ada dua hal menarik dari hasil tersebut.

**Pertama, performa satu kamera tidak bisa langsung digunakan untuk memperkirakan kapasitas banyak kamera.**

Misalnya, jika satu kamera membutuhkan 16 ms per frame, bukan berarti server otomatis mampu menangani puluhan kamera dengan performa yang sama.

Ketika beberapa proses berjalan bersamaan, mereka harus berbagi sumber daya komputasi. Akibatnya, waktu pemrosesan setiap kamera dapat meningkat.

**Kedua, jenis core CPU juga dapat memengaruhi performa.**

Pada laptop Intel Core i7-12700H, terdapat dua jenis core dengan karakteristik berbeda, yaitu Performance-core (P-core) dan Efficiency-core (E-core).

Dalam pengujian ini, proses pada P-core menghasilkan latency sekitar 48,7 ms, sedangkan pada E-core sekitar 105,2 ms.

Perbedaan tersebut menunjukkan bahwa pembagian beban kerja ke core yang berbeda perlu diperhatikan ketika membangun sistem Computer Vision dengan banyak kamera.

Namun, pengujian ini belum cukup untuk memastikan bahwa jenis core menjadi satu-satunya penyebab perbedaan tersebut.

## 4. Apa Artinya untuk Deployment Computer Vision?

Dari seluruh hasil pengujian, ada beberapa pelajaran praktis yang bisa diambil.

**1. Jangan memilih format model hanya berdasarkan hasil benchmark satu perangkat.**

Jika ONNX menjadi yang tercepat pada NVIDIA GPU, bukan berarti ONNX akan selalu menjadi pilihan terbaik pada CPU atau Intel Integrated GPU.

Setiap target deployment perlu diuji secara langsung.

**2. Optimasi model harus mempertimbangkan hardware dan runtime.**

Mengubah model menjadi INT8 atau ONNX tidak otomatis membuatnya lebih cepat.

Kombinasi model, format ekspor, runtime, dan perangkat yang digunakan perlu dievaluasi sebagai satu kesatuan.

**3. Ukuran model perlu disesuaikan dengan kapasitas perangkat.**

Model yang lebih besar tidak selalu menjadi pilihan terbaik. Sebaliknya, model kecil juga belum tentu memberikan efisiensi terbaik pada setiap perangkat.

Pemilihan model harus mempertimbangkan kebutuhan aplikasi dan kemampuan infrastruktur.

**4. Benchmark satu kamera belum cukup untuk deployment multi-kamera.**

Jika target aplikasi adalah CCTV analytics, pengujian harus mencakup beberapa stream sekaligus.

Perencanaan kapasitas perlu memperhitungkan kenaikan latency akibat penggunaan resource secara bersamaan.

## 5. Kesimpulan

Eksperimen ini menunjukkan bahwa **tidak ada satu format model yang selalu memberikan performa terbaik pada semua perangkat**.

Model YOLO26 yang sama, dengan bobot dan parameter inferensi yang sama, dapat menghasilkan waktu pemrosesan yang sangat berbeda ketika dijalankan pada infrastruktur yang berbeda.

Bahkan, artefak OpenVINO INT8 yang sama mencatat latency 16 ms pada laptop dengan Intel Integrated GPU, tetapi mencapai 4.460 ms pada Cloud Server ARM. Perbedaannya sekitar 278 kali lipat.

Eksperimen ini juga memperlihatkan bahwa:
- ONNX menjadi pilihan tercepat pada NVIDIA T4 dan Cloud Server ARM dalam pengujian ini.
- OpenVINO INT8 memberikan hasil terbaik pada laptop dengan Intel Integrated GPU.
- INT8 tidak selalu lebih cepat dibandingkan FP32.
- Model yang lebih besar dapat memberikan tambahan beban komputasi yang sangat berbeda antarperangkat.
- Performa satu kamera tidak dapat langsung digunakan untuk memperkirakan kapasitas sistem multi-kamera.

**Pelajaran utamanya: model yang berhasil dijalankan belum tentu siap digunakan dalam produksi.**

Dalam membangun aplikasi Computer Vision, proses deployment perlu mempertimbangkan lebih dari sekadar model dan akurasinya. Perangkat keras, runtime, format model, kebutuhan latency, serta jumlah stream yang akan diproses merupakan bagian dari keputusan teknis yang sama pentingnya.

Karena itu, pendekatan yang lebih tepat bukan mencari satu format model terbaik untuk semua perangkat, melainkan melakukan pengujian dan memilih konfigurasi terbaik sesuai lingkungan deployment yang dituju.

---

**Reproducibility**

Eksperimen menggunakan Python 3.13, PyTorch 2.15.0, ONNX Runtime 1.32.0, dan OpenVINO 2026.5.0.