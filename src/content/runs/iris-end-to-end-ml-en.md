---
title_id: 'End-to-End ML Iris: Pipeline Anti-Leakage sampai Microservices'
title_en: 'End-to-End Iris ML: From an Anti-Leakage Pipeline to Microservices'
excerpt_id: 'Pipeline klasifikasi Iris yang memisahkan data sebelum preprocessing untuk mencegah leakage, lalu men-deploy modelnya sebagai tiga microservice: auth JWT, ML-API, dan web app Streamlit.'
excerpt_en: 'An Iris classification pipeline that splits the data before preprocessing to prevent leakage, then deploys the model as three microservices: JWT auth, an ML API, and a Streamlit web app.'
category: ML-Ops
status: deployed
year: '2023'
metrics:
  - { k: 'DTC accuracy', v: '100%' }
  - { k: 'LR/SVC accuracy', v: '96.7%' }
tags: ['End-to-End ML', 'Anti-Leakage', 'Microservices', 'Flask', 'Streamlit']
stack: 'Python · scikit-learn · Flask · JWT · Streamlit · joblib'
dataset: 'UCI Iris (150 rows, 3 classes, 4 features)'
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

Most ML projects stop at the notebook. This one was deliberately built end-to-end: from raw data to a model a web app can call, with one principle guarded from the pipeline's first lines - **no information from the validation set may leak into training**.

The focus is not conquering the Iris dataset (150 rows, three flower classes, four morphology features). Iris was chosen precisely because it is simple, so attention can go to the two things that are usually skipped: how the pipeline is ordered to avoid leakage, and how the model is deployed as services.

## The deciding design choice: split first, preprocess second

The order inside `prepare_data()` is the core of the project:

1. Encode the class labels
2. **Split train/validation 80/20, stratified** (seed `949672`) - the data is separated only at this step
3. Feature engineering on train: two area features, `sepal_area = sepal_length × sepal_width` and `petal_area = petal_length × petal_width` - the raw features are dropped
4. Scaling: the `StandardScaler` is fitted on training data only, then used to transform the validation set

Because the split happens before feature engineering and scaling, validation statistics never shape the training transformation. The scaler and label encoder state is stored in `pipeline.bin` (via joblib) and replayed exactly in production.

## Three models compared, not silently picked

| Model | Accuracy | Precision (macro) | Recall (macro) | F1 (macro) |
|---|---:|---:|---:|---:|
| Logistic Regression | 96.7% | 97.0% | 96.7% | 96.7% |
| **Decision Tree** | **100%** | **100%** | **100%** | **100%** |
| SVC (with probabilities) | 96.7% | 97.0% | 96.7% | 96.7% |

Validation uses 30 unseen rows (10 per class). The only LR and SVC error is the same one: a single Iris Virginica predicted as Versicolour - clearly visible in the automatic confusion matrix report.

![Iris pipeline metrics report 2023](./images/iris_metrics_result.png)

*Automatic report of the 25 May 2023 run: train vs validation distribution comparison, metrics for all three models, and confusion matrices. Source: the `result/` folder of the End-to-End-ML repo.*

## From `pipeline.bin` to three microservices

Production is split into three services communicating over HTTP:

- **Auth Service** (`auth.py`, Flask + JWT) - `POST /auth/login` issues an access token, `GET /auth/validate/<token>` validates it. Credentials live in `.env`, not in code.
- **ML API** (`api.py`, Flask) - `POST /v1/predict/realtime/<4 features>` for custom input and `POST /v1/predict/by_index/<index>` for a dataset row. The token is validated first, the pipeline is loaded from `pipeline.bin`, then all three models predict at once with their probabilities.
- **Web App** (`web_app.py`, Streamlit) - a login page that obtains a token from the Auth Service, then a main page with two tabs: custom-input prediction and prediction of an existing dataset row by index.

The development pipeline itself finishes in about 4 seconds (including downloading the data from UCI) and generates Excel + PNG reports automatically - the same pattern applies to subsequent runs.

## Limitations

Iris is too small and too clean to conclude anything about generalization: 30 validation rows give coarse metric resolution (one wrong row = 3.3 percentage points), and the 100% vs 96.7% gap is *one* row. This single-split validation has no drift monitoring, scheduled retraining, or load testing yet - it proves the pipeline-to-production path works, not that the model is ready for real-world data.

You can check out the full code here: [click here](https://github.com/m-nanda/End-to-End-ML)
