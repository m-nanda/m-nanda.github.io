---
title_id: 'Mengolah 167 Juta Baris di RAM 12,7 GB: Pandas vs Polars'
title_en: 'Processing 167M Rows on 12.7 GB RAM: Pandas vs Polars'
excerpt_id: 'Strategi hemat memori: streaming out-of-core, downcasting tipe data, dan cara menahan OOM tanpa upgrade hardware.'
excerpt_en: 'Memory-efficient strategies: out-of-core streaming, type downcasting, and surviving OOM without a hardware upgrade.'
type: eksperimen
date: 2026-12-09
read: 9
tags: ['Pandas', 'Polars', 'Memory Optimization', 'Benchmark']
lang: en
---

## The surface vs. what happens underneath

Looking at a clean two-chart energy consumption report, the workflow seems trivial: load some CSVs, run a `groupby()`, and plot the results.

![London Smart Meter Analytics - heatmap & line charts](./images/smart-meter-charts.png)

From the public **London Smart Meter (Low Carbon London)** dataset, half-hourly electricity readings across thousands of London households, two patterns stand out immediately: household load spikes every evening between 17:00 and 21:00, and customers on dynamic *Time-of-Use* (ToU) tariffs consistently consume less than those on standard flat tariffs. This tariff gap is descriptive only (observational), not evidence of a causal effect of the tariff scheme.

If you are working with 500,000 or even 5 million rows, a standard laptop handles this without breaking a sweat. The catch here is scale: those charts were aggregated from **167 CSV files (~8.5 GB / ~167 million rows)** inside a standard Google Colab runtime capped at **12.7 GB of system RAM**.

When raw CSVs hit 8.5 GB, loading everything into memory at once triggers massive Python/Arrow allocation overhead, pushing memory past the 12.7 GB ceiling and killing the kernel (Out-of-Memory) before a single aggregation runs.

## Why hardware & memory efficiency matter right now

With hardware, SSD, and DRAM prices climbing, and high-memory cloud instances or managed Spark clusters adding recurring monthly overhead, throwing more RAM at every data bottleneck isn't always practical for solo practitioners, students, or lean engineering teams.

Before scaling up hardware, it is worth testing how far single-node Python can go when we control **how data enters memory** and **how each column is typed**.

## The 3-layer benchmark setup (comparable pipelines, not identical functions)

Instead of pitting default Pandas against fully tuned Polars, I tested both libraries across three progressive combinations on two scales (10 files / ~10M rows vs. full 167 files / ~8.5 GB), isolating every run in a separate OS subprocess (`subprocess.run`) so an OOM crash wouldn't wipe out the main session. Note this is a pipeline comparison, not a micro-benchmark of identical functions: Pandas reads in 500k-row chunks while Polars scans lazily in file batches, so only total time is comparable across engines.

### Layer 1 - Eager in-memory (Float64)

Loading all files directly into RAM with default 64-bit types:

```python
# Pandas (Eager)
df = pd.concat([pd.read_csv(f) for f in files], ignore_index=True)

# Polars (Eager)
df = pl.concat([pl.read_csv(f) for f in files])
```

### Layer 2 - Out-of-core streaming (Float64)

Instead of holding the whole dataset in RAM, data is processed in bounded slices:

```python
# Pandas: bounded chunks + exact single-pass statistics
for f in files:
    for chunk in pd.read_csv(f, chunksize=500_000):
        # accumulate Sum, SumSq, and Count per group
        # (avoiding chunk-mean bias)
        ...
```

```python
# Polars: lazy scan + streaming engine in batches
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

Key parameters that make this work:

1. `chunksize=500_000` (Pandas): caps peak memory per iteration to 500k rows (~25-40 MB) rather than all 167M rows at once.
2. `pl.scan_csv(..., low_memory=True)` (Polars): builds a logical query plan without reading data upfront, reducing parser buffer overhead.
3. `engine="streaming"` in `pl.collect_all()`: executes the query plan in streaming batches so intermediate frames are discarded as soon as partial aggregates are computed.
4. **Single-pass statistics (Sum, SumSq, Count):** never average the averages of uneven chunks. Tracking sum, sum of squares, and row count lets you reconstruct the exact global mean and standard deviation, mathematically identical to an in-memory pass. At float32 precision (Layer 3) the result matches within tolerance: the full-scale `Check_Mean_KWH` is 0.211964 vs 0.211965 for the other configurations, a difference of about 1e-6 from float32 rounding.

### Layer 3 - Out-of-core streaming + type downcasting

Combining Layer 2 with explicit, compact schema definitions:

```python
schema_overrides = {
    "KWH": pl.Float32,         # 4 bytes instead of 8 bytes (50% numeric RAM cut)
    "Tariff": pl.Categorical,  # dictionary-encoded codes instead of repeated strings
}
# derived time features (Hour & DayOfWeek) cast to pl.Int8 (1 byte instead of 8)
```

## Benchmark results: switching libraries isn't enough on its own

![Pandas vs Polars per Skala & Layer - Small Multiples Dumbbell Chart](./images/time-resources.png)
![Complete Benchmark Results Table](./images/Full-Table.png)

Three practical takeaways stand out from the numbers:

1. **Eager loading fails regardless of the library.** On 10M rows, Layer 1 runs fine (Polars actually uses slightly more RAM than Pandas: 2,276 MB vs. 1,538 MB). At 167M rows (8.5 GB), both Pandas and Polars Layer 1 failed with OOM, leaving no measurable peak RAM because the process was killed before it could report. Simply replacing `pd.read_csv()` with `pl.read_csv()` does not solve memory bottlenecks.
2. **Streaming is what rescues memory; downcasting is only a refinement.** Moving to Layer 2 turned the full-scale run that previously died with OOM into a completed one: peak RAM fell to 1,306 MB in Pandas (409.7s) and 504 MB in Polars (173.8s). Layer 3 then saves only about 3-10% more RAM than Layer 2 at a similar total time - Polars peaks at **452 MB** and finishes in **181.0s (~3.0 minutes)**, 2.3x faster and 2.7x smaller in memory footprint than Pandas at the same combination.
3. **Decouple heavy aggregation from visualization.** The final Polars Layer 3 output was saved as a compact `.parquet` summary table, making downstream Matplotlib/Seaborn plotting instantaneous without ever touching the 8.5 GB raw CSVs again.

Method note: each configuration was run once, so the figures above come without a variance estimate - read them as strong indications, not publication-grade final values.

## Closing thought

When memory and compute budgets are tight, architectural discipline beats hardware upgrades. With a 452 MB peak footprint in this run, a workload that crashes a 12.7 GB cloud instance can comfortably run on a modest 8 GB laptop or a lightweight container.

Full code: [click here](https://github.com/m-nanda/big-data-without-oom)