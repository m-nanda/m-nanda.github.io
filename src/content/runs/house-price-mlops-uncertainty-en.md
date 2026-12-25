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
dataset: 'Boston Housing via the v1.0.0 data repo (506 tracts, 13 features + MEDV)'
role_id: 'Solo developer'
role_en: 'Solo developer'
impact_id: 'Setiap prediksi ditandai certain/uncertain dari interval kuantil, lalu terpantau di dashboard'
impact_en: 'Every prediction is flagged certain/uncertain from its quantile interval, then tracked on a dashboard'
cover:
  kind: interval
  title: 'Prediction intervals (Linear + QR, $000)'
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

A point prediction has a weakness that rarely gets discussed: it answers "how much?" without ever answering "how sure?". This project was built around the second question. Its model predicts a house price **and its interval**, and the operational rule is simple: a prediction inside its interval, with a narrow enough interval, is marked *certain*; anything else is *uncertain*, and all of it is monitored, not left alone.

It is one project living in four GitLab repos, built in sequence over Jun-Aug 2024: data → modelling → deployment → monitoring.

## 1. Versioned data (v1.0.0)

The data repo is the foundation for every later stage, and it was released as a version (tag `1.0.0`). The other repos consume *that* version, not a CSV that silently changes. The flow: fetch the CSV from `DATA_SOURCE`, validate every row against a Pydantic schema (failing rows are dropped), split train/test 80/20 (404/102 rows of 506 total), then scale with a `StandardScaler` fitted on the training data only, for float features only. The target is `MEDV`, the median home value (`$000`) from 13 features of the 1970 Boston SMSA.

Data repo: [click here](https://gitlab.com/m-nanda/house-price)

## 2. Modelling: a main regressor plus an interval regressor

Modelling is deliberately split into two roles:

- The **main regressor** predicts a single price. Four candidates are compared through a YAML config: Linear Regression (baseline), Ridge, Huber (robust to outliers), and Random Forest (500 trees, `criterion=absolute_error`).
- The **secondary regressor** predicts an interval, not a point: lower and upper estimators from Quantile Regression (0.1/0.9 quantiles) and Gradient Boosting with `loss=quantile`. This interval is what gets scored with *pinball loss*: the metric for quantile quality, not point accuracy.

Every experiment, hyperparameter, and model artifact (`*_v1.0.0.bin`) is tracked in Neptune.ai; deployment pulls the model from there, not from a local file.

Modelling repo: [click here](https://gitlab.com/m-nanda/house-price-modelling)

## 3. Deployment: FastAPI, Docker, and the uncertain flag

The deployment service (FastAPI) loads the main regressor, both interval estimators, and the preprocessor from Neptune, then exposes `POST /predict/` accepting the 13 features as JSON. This is where the interval becomes a decision:

> A prediction is **certain** only if the point prediction lies inside the interval **and** the interval width does not exceed `WIDE_THRESHOLD`. Fail either test → **uncertain**.

The app is containerized with Docker (`docker build`/`docker run`, port 8000), and there is an `aws` branch for its cloud deployment. This repo also writes every prediction result, together with its uncertain status, to DynamoDB.

Deployment repo: [click here](https://gitlab.com/m-nanda/house-price-deployment) (AWS branch: [click here](https://gitlab.com/m-nanda/house-price-deployment/-/tree/aws?ref_type=heads))

## 4. Monitoring: uncertainty you can see

The final repo is a Streamlit dashboard on top of DynamoDB. Because every API call is recorded, the dashboard can show a prediction overview, hourly/daily/monthly/yearly aggregations, interval-width changes, and examples of predictions falling outside their interval.

![Prediction-uncertainty monitoring dashboard](./images/houseprice_dashboard_overview.png)

*Monitoring dashboard: prediction summary and uncertain status from DynamoDB.*

![An uncertain prediction example: outside the interval](./images/houseprice_dashboard_uncertain.png)

*An uncertain case: the interval width changed and the point prediction lies outside its interval. This is the signal a plain point prediction never gives you.*

Monitoring repo: [click here](https://gitlab.com/m-nanda/house-price-monitoring)

## Limitations

The Boston Housing dataset is a vehicle for the pipeline, not a basis for conclusions: just 506 observations from the 1970 Boston SMSA, long *deprecated* in scikit-learn for its provenance and historical bias, and not generalizable to any property market today. The modelling repo's README defines the metrics (MAE, MSE, RMSE, pinball loss) without publishing result numbers; the actual figures live in Neptune behind a token, so this run deliberately carries no performance scores. Monitoring also requires the AWS deployment and at least one recorded batch of predictions to display.

## Four repos, one lifecycle

- **Data**: fetch, Pydantic validation, split, scaler, v1.0.0 release: [click here](https://gitlab.com/m-nanda/house-price)
- **Modelling**: main + interval regressors via YAML config and Neptune: [click here](https://gitlab.com/m-nanda/house-price-modelling)
- **Deployment**: FastAPI + Docker with uncertainty detection: [click here](https://gitlab.com/m-nanda/house-price-deployment) (AWS version: [click here](https://gitlab.com/m-nanda/house-price-deployment/-/tree/aws?ref_type=heads))
- **Monitoring**: Streamlit dashboard on DynamoDB: [click here](https://gitlab.com/m-nanda/house-price-monitoring)
