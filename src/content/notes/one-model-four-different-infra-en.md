---
title_id: 'Satu Model, Empat Perangkat: Apakah YOLO26 Memiliki Performa yang Sama di Mana Saja?'
title_en: 'One Model, Four Devices: Does YOLO26 Perform the Same Everywhere?'
excerpt_id: 'Eksperimen membandingkan performa inferensi YOLO26 pada empat lingkungan komputasi. Mengapa model dan format yang sama bisa menghasilkan kecepatan berbeda di setiap perangkat?'
excerpt_en: 'An experiment comparing YOLO26 inference performance across four computing environments. Why can the same model and format deliver different speeds on different devices?'
type: eksperimen
date: 2026-12-14
read: 12
tags: ['Computer Vision', 'YOLO26', 'Model Deployment', 'Inference Benchmark', 'ONNX', 'OpenVINO']
lang: en
---

# One Model, Four Devices: Does YOLO26 Perform the Same Everywhere?

When building Computer Vision applications, choosing a model with good accuracy is only part of the equation.

Imagine a CCTV monitoring system that uses YOLO26 to detect vehicles. The model works well on a development laptop. However, when deployed to another computer, a cloud server, or an edge device, the detection process suddenly becomes much slower.

The model is the same. Even the model weights are identical.

So, why does this happen?

One possible reason is that different devices have different hardware characteristics and software support. A model format that runs efficiently on one device does not necessarily deliver the same performance on another.

This experiment explores one simple question:

**Is there a single model format that consistently delivers the best performance, regardless of the device?**

To answer this, I tested YOLO26 across four computing environments with different combinations of CPUs, GPUs, and inference runtimes.

## 1. Understanding the Problem: The Same Model Does Not Always Run at the Same Speed

After a Machine Learning model has been trained, it usually needs to be prepared for its deployment environment.

This process is known as model export. For example, a model originally developed using PyTorch can be exported into formats such as ONNX or OpenVINO.

The following formats and technologies were compared in this experiment:

- **PyTorch (.pt):** The native model format used during development.
- **ONNX Runtime:** A runtime designed to execute ONNX models across different types of hardware.
- **OpenVINO FP32:** Intel's model format and runtime using 32-bit floating-point precision.
- **OpenVINO INT8:** A model variant that uses 8-bit numerical representation to reduce computational requirements and potentially improve inference speed.

The INT8 version was created through a process called *Post-Training Quantization* (PTQ). In simple terms, this process converts the numerical representation used by the model into a more compact format without requiring the model to be retrained from scratch.

In theory, INT8 models can run faster and use fewer resources. However, the actual performance still depends on how well the hardware and software support these operations.

This is where the experiment begins.

## 2. Experiment Design

I used three YOLO26 model sizes:

- YOLO26n (Nano): The smallest and lightest model.
- YOLO26s (Small): A small-sized model.
- YOLO26m (Medium): A larger model with higher computational requirements.

All three models use pretrained COCO weights covering 80 object classes.

The models were exported using the same process. For INT8, calibration was also performed once using the COCO128 dataset. The resulting model artifacts were then distributed across all testing environments.

This approach ensures that the differences in results are not caused by using different model weights or calibration processes.

### Testing Environments

The experiments were conducted across four computing environments:

| Device | Main Specifications | Accelerator |
|---|---|---|
| Local Laptop | Intel Core i7-12700H | Intel Integrated GPU |
| Google Colab GPU | Xeon, 2 vCPUs | NVIDIA Tesla T4 |
| Google Colab CPU | Xeon, 2 vCPUs | CPU only for ONNX testing |
| Cloud Server | ARM Neoverse-N3, 6 cores | CPU |

Each environment used the relevant inference runtimes for its configuration, including PyTorch, ONNX Runtime, and OpenVINO.

### How Was Performance Measured?

The experiment used a 60-second CCTV video with a resolution of 2560 × 1440 at 30 FPS.

All configurations used the same inference parameters:

- Model input: 640 × 640.
- Confidence threshold: 0.25.
- Warmup: 10 frames.
- Test duration: 60 seconds per configuration.

The main metric was **latency**, which refers to the time required to process a single frame.

Two measurements were considered:

- **p50:** The median processing time across all measurements. It represents typical performance.
- **p95:** The processing time below which approximately 95% of measurements fall. It helps identify occasional slowdowns during inference.

As a reference, a 30 FPS CCTV video provides approximately 33.3 milliseconds to process each frame. To keep up with the incoming video stream, the system ideally needs to process each frame within that time.

## 3. Experiment Results

### 3.1 No Single Format Is Always the Fastest

The results show that the best-performing model format varies across devices.

The following table shows YOLO26n inference latency, with all values reported as p50 in milliseconds.

![Latency ladder: p50 (points) and p95 tail (lines) across hosts and backends](images/L1_latency_ladder_en.png)

| Device | PyTorch | ONNX | OpenVINO FP32 | OpenVINO INT8 |
|---|---:|---:|---:|---:|
| Laptop | 37.9 | 34.3 | 16.8 | **16.0** |
| Colab + T4 | 41.1 | **20.4** | 54.0* | 45.7* |
| Cloud Server ARM | 62.9 | **41.7** | 557 | 4,460 |
| Colab CPU-only | 41.3** | 217 | 59.8* | **51.6*** |

*Notes:*
- Bold values indicate the fastest results among comparable configurations.
- \* The actual execution device used by OpenVINO on Colab has not been verified.
- \** The PyTorch test on Colab CPU unexpectedly ran on the GPU, so it cannot be used as a CPU baseline.

Several findings stand out.

**First, OpenVINO INT8 was the fastest option on the laptop.**

With a latency of 16 ms, the model processed each frame faster than the other tested formats. This is a promising result for applications targeting 30 FPS video processing.

**Second, ONNX was the fastest option on Colab with the NVIDIA T4.**

It achieved a latency of 20.4 ms. Interestingly, OpenVINO was slower in this environment, even though the same model was used.

**Third, the results on the ARM Cloud Server were significantly different.**

OpenVINO INT8 required approximately 4,460 ms to process a single frame, while ONNX required only 41.7 ms.

This means the same INT8 model artifact can have a latency difference of approximately **278 times** between the laptop and the cloud server.

These findings show that successfully running a model on one device does not guarantee that it will deliver similar performance on another.

### 3.2 Can Every Device Handle 30 FPS Video?

Knowing which model is the fastest is not enough. We also need to determine whether its performance meets the application's requirements.

For a 30 FPS video, each frame needs to be processed within approximately 33.3 ms.

Based on the best valid configuration for each device:

| Device | Model | Latency | Performance |
|---|---|---:|---|
| Laptop | YOLO26n | 16.0 ms | Meets target |
| Laptop | YOLO26s | 21.4 ms | Meets target |
| Laptop | YOLO26m | 33.9 ms | Near the limit |
| Colab + T4 | YOLO26n | 20.4 ms | Meets target |
| Colab + T4 | YOLO26s | 21.5 ms | Meets target |
| Colab + T4 | YOLO26m | 31.2 ms | Meets target |
| Cloud Server | YOLO26n | 41.7 ms | Below target |
| Colab CPU-only | YOLO26n | 51.6 ms | Below target |

The results show that real-time inference performance is not determined by model size alone.

The laptop with an Intel Integrated GPU was able to run YOLO26n and YOLO26s relatively quickly. Meanwhile, the cloud server with six CPU cores could not meet the 30 FPS target using its best-performing configuration.

In other words, a device with seemingly higher specifications does not necessarily deliver better inference performance for a particular workload.

### 3.3 Larger Models: How Much More Computing Power Do They Need?

YOLO26 comes in several model sizes. Generally, larger models have greater capacity for object detection tasks, but they also require more computation.

The question is: does the increase in processing time always scale proportionally with model size?

Here is a comparison of YOLO26n and YOLO26m latency across several configurations:

| Device and Format | YOLO26n | YOLO26m | Increase |
|---|---:|---:|---:|
| T4 - ONNX | 20.4 ms | 31.2 ms | 1.5× |
| Laptop - OpenVINO INT8 | 16.0 ms | 33.9 ms | 2.1× |
| Cloud Server - ONNX | 41.7 ms | 351.3 ms | 8.4× |
| Laptop - ONNX CPU | 34.3 ms | 281.9 ms | 8.2× |

The increase in latency varies significantly across environments.

On the NVIDIA T4, moving from the Nano model to the Medium model increased latency by only 1.5 times. On the ARM Cloud Server, the increase reached approximately 8.4 times.

This suggests that devices with suitable hardware accelerators can handle increases in model size more efficiently.

From a deployment perspective, this is important because choosing the smallest model is not always necessary. On the right hardware, a larger model may still deliver performance that meets the application's requirements.

### 3.4 INT8 Is Not Always Faster

One of the main reasons for using INT8 is to reduce computational overhead.

However, this experiment shows that INT8 does not always improve performance.

On the laptop, OpenVINO INT8 improved inference speed compared to FP32:

- YOLO26n: approximately 1.05× faster.
- YOLO26s: approximately 1.21× faster.
- YOLO26m: approximately 1.58× faster.

On the ARM Cloud Server, the results were the opposite. INT8 was significantly slower than FP32. In fact, YOLO26m failed to process even a single frame within the 60-second testing period.

Why does this happen?

Because changing the numerical format alone does not guarantee faster execution.

The runtime must also have an efficient implementation of the required operations for the target CPU or GPU architecture.

In other words, a device may support INT8 instructions at the hardware level, but the software running the model may not be able to use those capabilities efficiently.

This is one reason why model optimization should always be tested on the actual target device.

### 3.5 What Happens When the System Uses Multiple Cameras?

The previous tests used only a single video stream. However, real-world applications such as CCTV analytics often require a single server to process multiple camera streams simultaneously.

To investigate this, I also conducted a test using four inference processes running at the same time. Each process had its own video decoder and model instance.

The results showed a considerable increase in latency.

![Latency inflation: single camera vs 4 cameras](images/L3_kontensi_multicam_en.png)

| Device | 1-Camera Latency | 4-Camera Latency | Increase |
|---|---:|---:|---:|
| Laptop | 16.0 ms | 48.7-105.2 ms | 3.0-6.6× |
| Colab + T4 | 20.4 ms | 74-77 ms | 3.6-3.7× |
| Cloud Server | 41.7 ms | 103-195 ms | 2.5-4.7× |
| Colab CPU-only | 51.6 ms | ~750 ms | 14.5×* |

\* The Colab CPU-only result was affected by a device-selection issue in the previous test. Therefore, it is not a valid CPU-to-CPU comparison.

Two interesting observations emerged from this test.

**First, single-camera performance cannot be used directly to estimate multi-camera capacity.**

For example, if one camera requires 16 ms per frame, it does not mean that the server can automatically handle dozens of cameras with the same performance.

When multiple processes run simultaneously, they compete for the same computing resources. As a result, the processing time for each camera can increase.

**Second, CPU core types can also affect performance.**

The Intel Core i7-12700H laptop has two types of CPU cores with different characteristics: Performance-cores (P-cores) and Efficiency-cores (E-cores).

In this experiment, processes running on P-cores achieved approximately 48.7 ms latency, while those running on E-cores reached approximately 105.2 ms.

This difference highlights why workload distribution across different CPU cores should be considered when building multi-camera Computer Vision systems.

However, the current experiment is not sufficient to establish CPU core type as the only cause of this performance difference.

## 4. What Do These Results Mean for Computer Vision Deployment?

Several practical lessons can be drawn from the experiment.

**1. Do not choose a model format based only on benchmarks from one device.**

If ONNX is the fastest option on an NVIDIA GPU, it does not mean that ONNX will always be the best choice for a CPU or Intel Integrated GPU.

Each deployment target should be tested directly.

**2. Model optimization must consider both hardware and runtime.**

Converting a model to INT8 or ONNX does not automatically make it faster.

The combination of model, export format, runtime, and target device needs to be evaluated as a whole.

**3. Model size should match the device's capabilities.**

A larger model is not always the best choice. On the other hand, a smaller model does not necessarily provide the best efficiency on every device.

Model selection should consider both application requirements and available infrastructure.

**4. Single-camera benchmarks are not enough for multi-camera deployment.**

If the target application is CCTV analytics, testing should include multiple video streams running simultaneously.

Capacity planning must account for the additional latency caused by resource contention.

## 5. Conclusion

This experiment shows that **there is no single model format that consistently delivers the best performance across all devices**.

The same YOLO26 model, with identical weights and inference parameters, can produce significantly different processing times when executed on different hardware environments.

In fact, the same OpenVINO INT8 artifact recorded a latency of 16 ms on a laptop with an Intel Integrated GPU, but reached 4,460 ms on an ARM Cloud Server. That is a difference of approximately 278 times.

The experiment also highlights several other findings:

- ONNX was the fastest option on the NVIDIA T4 and ARM Cloud Server in these tests.
- OpenVINO INT8 delivered the best results on the laptop with an Intel Integrated GPU.
- INT8 is not always faster than FP32.
- Larger models can introduce very different computational costs depending on the device.
- Single-camera performance cannot be directly used to estimate multi-camera system capacity.

**The key takeaway: a model that runs successfully is not necessarily ready for production.**

Building a Computer Vision application requires more than choosing a model and evaluating its accuracy. Hardware, runtime, model format, latency requirements, and the number of video streams to be processed are all equally important parts of deployment decisions.

Rather than looking for one model format that works best everywhere, a more practical approach is to benchmark different configurations and select the most suitable one for the target deployment environment.

---

**Reproducibility**

The experiments used Python 3.13, PyTorch 2.15.0, ONNX Runtime 1.32.0, and OpenVINO 2026.5.0.