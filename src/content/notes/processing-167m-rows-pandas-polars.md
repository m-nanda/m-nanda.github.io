---
title_id: 'Mengolah 167 Juta Baris di RAM 12,7 GB: Pandas vs Polars'
title_en: 'Processing 167M Rows on 12.7 GB RAM: Pandas vs Polars'
excerpt_id: 'Strategi hemat memori: streaming out-of-core, downcasting tipe data, dan cara menahan OOM tanpa upgrade hardware.'
excerpt_en: 'Memory-efficient strategies: out-of-core streaming, type downcasting, and surviving OOM without a hardware upgrade.'
type: eksperimen
date: 2026-12-09
read: 9
tags: ['Pandas', 'Polars', 'Memory Optimization', 'Benchmark']
lang: id
---

## Permukaan grafik vs. realita di balik layar

Kalau melihat hasil visualisasi pola pemakaian listrik rumah tangga, prosesnya terkesan sederhana: baca file CSV, lakukan `groupby()`, lalu gambar grafiknya.

![London Smart Meter Analytics - heatmap & line chart](./images/smart-meter-charts-id.png)

Dari dataset publik **London Smart Meter (Low Carbon London)**, rekaman konsumsi listrik per 30 menit dari ribuan rumah tangga di London, dua insight utama langsung terlihat: beban listrik selalu memuncak setiap sore pukul 17.00-21.00, dan pelanggan dengan skema tarif dinamis (*Time-of-Use* / ToU) tercatat lebih hemat dibanding pelanggan tarif tetap (*Standard*). Angka tarif ini deskriptif (observasional), bukan bukti sebab-akibat dari skema tarifnya.

Jika datanya hanya ratusan ribu hingga 1-10 juta baris, laptop standar pun masih sanggup mengolahnya dengan cara biasa. Tantangannya muncul karena grafik ini dirangkum dari **167 file CSV (~8,5 GB / ~167 juta baris)** di lingkungan Google Colab gratis yang kapasitas RAM-nya mentok di **12,7 GB**.

Begitu 8,5 GB data mentah dibaca sekaligus ke memori, overhead alokasi objek di Python langsung menembus batas 12,7 GB dan mematikan kernel (*Out-of-Memory*) sebelum perhitungan sempat berjalan.

## Kenapa strategi hemat RAM makin relevan sekarang?

Di tengah harga komponen laptop, SSD, dan RAM yang terus merangkak naik, ditambah biaya sewa cloud VM bermemori besar yang tidak murah, langsung upgrade spesifikasi setiap kali pipeline crash bukanlah solusi paling bijak, terutama bagi mahasiswa, praktisi independen, maupun tim kecil.

Sebelum menambah kapasitas perangkat, ada baiknya melihat seberapa jauh mesin standar bisa dioptimalkan hanya dengan mengatur **cara data dibaca** dan **ukuran tipe datanya**.

## Desain uji coba 3 kombinasi (pipeline sebanding, bukan fungsi identik)

Agar perbandingan antara Pandas dan Polars adil, keduanya diuji dalam 3 skenario bertahap pada skala menengah (10 file / ~10 juta baris) dan skala penuh (167 file / ~8,5 GB). Setiap pengujian dijalankan dalam proses terpisah (`subprocess.run`) agar ketika terjadi OOM crash, sesi utama tetap aman. Perlu dicatat, ini perbandingan pipeline, bukan micro-benchmark fungsi identik: Pandas membaca per chunk 500 ribu baris, sedangkan Polars memindai lazy per batch file, sehingga hanya waktu total yang sebanding lintas engine.

### Kombinasi 1 - Load langsung ke memori (Float64)

Membaca seluruh file sekaligus ke RAM menggunakan tipe data bawaan 64-bit:

```python
# Pandas (Eager)
df = pd.concat([pd.read_csv(f) for f in files], ignore_index=True)

# Polars (Eager)
df = pl.concat([pl.read_csv(f) for f in files])
```

### Kombinasi 2 - Dicicil / out-of-core streaming (Float64)

Data tidak ditumpuk sekaligus di RAM, melainkan diproses bertahap per potongan kecil:

```python
# Pandas: baca per potongan + akumulasi statistik eksak
for f in files:
    for chunk in pd.read_csv(f, chunksize=500_000):
        # kumpulkan Sum, SumSq, dan Count per grup
        # (agar rata-rata global tidak bias)
        ...
```

```python
# Polars: lazy scan + streaming engine per batch
lazy_plans = [
    pl.scan_csv(f, low_memory=True)
      .group_by(["Tariff", "DayOfWeek", "Hour"])
      .agg([
          pl.col("KWH").sum().alias("Sum"),
          (pl.col("KWH") ** 2).sum().alias("SumSq"),
          pl.col("KWH").count().alias("Count"),
      ])
    for f in batch_files
]
batch_results = pl.collect_all(lazy_plans, engine="streaming")
```

Parameter kunci yang berperan penting:

1. `chunksize=500_000` (Pandas): membatasi pembacaan hanya 500 ribu baris per iterasi (~25-40 MB di RAM), lalu langsung dibersihkan setelah dihitung sarinya.
2. `pl.scan_csv(..., low_memory=True)` (Polars): menyusun rencana kueri (lazy plan) tanpa langsung memuat isi file ke memori, sekaligus menekan penggunaan buffer saat parsing CSV.
3. `engine="streaming"` pada `pl.collect_all()`: menjalankan agregasi secara mengalir per batch sehingga memori tetap datar.
4. **Statistik sekali jalan (Sum, SumSq, Count):** menghitung rata-rata dari rata-rata tiap potongan berisiko meleset jika jumlah baris per potongan berbeda. Dengan menyimpan jumlah total, jumlah kuadrat, dan banyak baris, nilai rata-rata dan standar deviasi akhir tetap identik dengan pemrosesan sekali jalan. Pada presisi float32 (Kombinasi 3) hasilnya tetap sama dalam toleransi: `Check_Mean_KWH` skala penuh bernilai 0,211964 vs 0,211965 pada konfigurasi lain, selisih sekitar 1e-6 akibat pembulatan float32.

### Kombinasi 3 - Streaming + diet tipe data (type downcasting)

Menggabungkan teknik dicicil pada Kombinasi 2 dengan penyesuaian tipe kolom agar lebih ringkas:

```python
schema_overrides = {
    "KWH": pl.Float32,         # 4 byte (hemat 50% dibanding Float64 yang 8 byte)
    "Tariff": pl.Categorical,  # kode integer ringan, bukan teks berulang
}
# kolom turunan waktu (Hour & DayOfWeek) diubah ke pl.Int8 (1 byte)
```

## Hasil adu cepat & adu irit memori

![Pandas vs Polars per Skala & Layer - Small Multiples Dumbbell Chart](./images/time-resources-id.png)
![Complete Benchmark Results Table](./images/Full-Table-Id.png)

Tiga catatan utama dari hasil pengujian ini:

1. **Ganti library saja tidak cukup jika cara bacanya masih ditumpuk di RAM.** Pada skala 10 juta baris, Kombinasi 1 masih berjalan lancar (bahkan Polars memakai RAM sedikit lebih besar dari Pandas: 2.276 MB vs 1.538 MB). Namun saat naik ke 167 juta baris (8,5 GB), Pandas maupun Polars di Kombinasi 1 sama-sama gagal OOM, dengan peak RAM yang tidak terukur karena proses mati sebelum sempat melaporkan.
2. **Kombinasi 2 yang menyelamatkan RAM; Kombinasi 3 hanya penyempurnaan.** Begitu beralih ke streaming, skala penuh yang tadinya gagal OOM menjadi selesai: puncak RAM 1.306 MB (Pandas, 409,7 detik) dan 504 MB (Polars, 173,8 detik) pada Kombinasi 2. Kombinasi 3 lalu hanya menambah hemat sekitar 3-10% RAM dibanding Kombinasi 2 pada waktu total yang serupa - Polars membutuhkan **452 MB RAM** dan selesai dalam **181,0 detik (~3,0 menit)**, 2,3x lebih cepat dan 2,7x lebih hemat memori dibanding Pandas pada kombinasi yang sama.
3. **Pisahkan tahap agregasi berat dan visualisasi.** Hasil akhir dari Polars Kombinasi 3 disimpan menjadi file agregasi ringkas berformat `.parquet`. Dengan begitu, proses pembuatan grafik berjalan instan tanpa perlu menyentuh 8,5 GB file CSV mentah lagi.

Catatan metode: setiap konfigurasi dijalankan satu kali, sehingga angka di atas belum disertai estimasi varians - bacalah sebagai indikasi yang kuat, bukan nilai final setara publikasi.

## Penutup

Dengan puncak penggunaan memori hanya 452 MB pada run ini, pekerjaan pengolahan ratusan juta baris data yang tadinya menumbangkan server 12,7 GB kini bahkan sanggup dijalankan di laptop standar ber-RAM 8 GB atau container ringan, tanpa harus terburu-buru mengeluarkan biaya untuk upgrade perangkat keras.

Full code: [klik di sini](https://github.com/m-nanda/big-data-without-oom)