# Student-Academic-Performance-Prediction-Using-Mathematical-Modelling_

# STUDENT PERFORMANCE ANALYTICS

**Tagline:** *Predict. Analyse. Improve.*  
**Course Context:** BTech 2nd-Year Equation Modelling Project

A full-stack academic ERP and predictive analytics web application designed exclusively for college lecturers to manage student academic records, upload bulk CSV/Excel datasets, train and inspect a Multiple Linear Regression mathematical model, predict final examination marks, identify students needing academic support, and export PDF/CSV performance reports.

---

## 1. Project Introduction

In higher education institutions, identifying academically at-risk students before final semester examinations is critical for timely mentoring and remedial intervention. **Student Performance Analytics** provides a unified, lecturer-only academic ERP dashboard powered by Multiple Linear Regression to transform continuous assessment data into actionable final-marks predictions and cohort analytics.

## 2. Problem Statement

Lecturers regularly collect attendance logs, internal assessment scores, assignment marks, quiz marks, and previous semester examination results across multiple classes and sections. However, these metrics are often fragmented across spreadsheets, making it difficult to mathematically quantify how continuous performance translates into final examination outcomes or to spot struggling students early in the semester.

## 3. Objectives

1. Provide a secure, lecturer-only academic ERP portal with first-time administrator initialization and session-based authentication.
2. Centralize student academic records with full CRUD, search, filtering, sorting, and pagination.
3. Enable bulk ingestion of student records and historical training datasets via validated `.csv` and `.xlsx` uploads.
4. Implement Multiple Linear Regression ($Y = b_0 + b_1X_1 + b_2X_2 + b_3X_3 + b_4X_4 + b_5X_5$) to learn variable weights from real historical data (or a clearly labeled synthetic demonstration dataset).
5. Present transparent model equations, coefficients, and test-set evaluation metrics (MAE, MSE, RMSE, $R^2$).
6. Deliver real-time class analytics, early intervention alerts, and downloadable PDF/CSV reports.

## 4. Existing System Limitations

- Manual spreadsheet tracking with high risk of duplicate or inconsistent student IDs.
- No standardized mathematical equation linking continuous internal indicators to final examination scores.
- Lack of row-wise validation when importing large student batches.
- Absence of interactive visual analytics and automated PDF/CSV academic reporting.

## 5. Proposed System

A modular client–server web application combining:
- **React + Vite + Tailwind CSS + Recharts** frontend ERP dashboard.
- **Flask + SQLAlchemy + Flask-Login + Flask-Bcrypt** REST API and SQLite persistence layer.
- **Scikit-learn + Pandas + NumPy + Joblib** machine learning training and inference pipeline.
- **ReportLab + OpenPyXL** for PDF report generation and Excel/CSV processing.

## 6. Mathematical Modelling & Equation Derivation

### 6.1 Regression Model Equation

We model the student's final examination marks $Y$ as a linear combination of five continuous academic variables:

$$Y = b_0 + b_1 X_1 + b_2 X_2 + b_3 X_3 + b_4 X_4 + b_5 X_5 + \varepsilon$$

| Symbol | Variable | Unit / Range | Description |
| :--- | :--- | :--- | :--- |
| $Y$ | `predicted_marks` | 0–100 marks | Predicted final examination marks (clamped to $[0, 100]$) |
| $X_1$ | `attendance` | 0–100% | Semester class attendance percentage |
| $X_2$ | `internal_marks` | 0–100 marks | Mid-term / internal examination score |
| $X_3$ | `assignment_marks` | 0–100 marks | Continuous coursework and assignment score |
| $X_4$ | `quiz_marks` | 0–100 marks | Periodic class quiz aggregate score |
| $X_5$ | `previous_marks` | 0–100 marks | Previous semester examination percentage |
| $b_0$ | Intercept | Constant | Baseline score when all $X_i = 0$ |
| $b_1 \dots b_5$ | Regression Coefficients | Slope weights | Marginal change in $Y$ per unit increase in $X_i$ holding others constant |

### 6.2 Ordinary Least Squares (OLS) Derivation

Given $n$ historical training observations arranged as design matrix $\mathbf{X} \in \mathbb{R}^{n \times 6}$ (with leading column of ones for $b_0$) and target vector $\mathbf{y} \in \mathbb{R}^{n}$:

$$\mathbf{y} = \mathbf{X}\boldsymbol{\beta} + \boldsymbol{\varepsilon}, \quad \boldsymbol{\beta} = [b_0, b_1, b_2, b_3, b_4, b_5]^T$$

The OLS objective minimizes the Residual Sum of Squares (RSS):

$$S(\boldsymbol{\beta}) = \|\mathbf{y} - \mathbf{X}\boldsymbol{\beta}\|_2^2 = (\mathbf{y} - \mathbf{X}\boldsymbol{\beta})^T(\mathbf{y} - \mathbf{X}\boldsymbol{\beta})$$

Setting the gradient with respect to $\boldsymbol{\beta}$ to zero yields the normal equations:

$$\frac{\partial S}{\partial \boldsymbol{\beta}} = -2\mathbf{X}^T(\mathbf{y} - \mathbf{X}\boldsymbol{\beta}) = \mathbf{0} \implies \mathbf{X}^T\mathbf{X}\hat{\boldsymbol{\beta}} = \mathbf{X}^T\mathbf{y}$$

When $\mathbf{X}^T\mathbf{X}$ is invertible, the closed-form estimator is:

$$\hat{\boldsymbol{\beta}} = (\mathbf{X}^T\mathbf{X})^{-1}\mathbf{X}^T\mathbf{y}$$

In implementation, `scikit-learn`'s `LinearRegression` solves this least-squares system numerically via SVD decomposition inside a `Pipeline` paired with a `SimpleImputer(strategy="median")` fit exclusively on the training split to prevent data leakage.

## 7. System Architecture

```text
[React + Vite ERP UI]  <--Axios (Session Cookie /api)-->  [Flask REST API]
                                                               |
        +------------------------------------------------------+--------------------------------+
        |                                                      |                                |
[SQLite + SQLAlchemy ORM]                        [ML Pipeline (Scikit-learn/Joblib)]   [ReportLab / Pandas / OpenPyXL]
 - lecturers, students, academic_records           - Reproducible 80/20 split           - CSV/XLSX validation & templates
 - training_records (isolated from roster)         - Imputer fit on X_train only        - Student & Class PDF/CSV exports
 - predictions, upload_history, model_history      - Serialized .joblib artifacts
```

## 8. Technology Stack

- **Frontend:** React 18, Vite 6, Tailwind CSS 4, React Router DOM 7, Axios, Recharts, Lucide React
- **Backend:** Python 3.14, Flask 3.1, Flask-SQLAlchemy, Flask-Login, Flask-Bcrypt, Flask-CORS, Gunicorn
- **Database:** SQLite with SQLAlchemy ORM
- **Machine Learning:** Pandas, NumPy, Scikit-learn, Joblib
- **File & Report Processing:** OpenPyXL, ReportLab

## 9. Database Design

- `lecturers`: `id`, `name`, `email` (unique), `password_hash`, `created_at`
- `students`: `id`, `student_id` (unique), `student_name`, `department`, `branch`, `semester`, `section`, `created_at`, `updated_at`
- `academic_records`: `id`, `student_id` (FK), `attendance`, `internal_marks`, `assignment_marks`, `quiz_marks`, `previous_marks`, `actual_final_marks` (nullable), `academic_session`, `created_at`
- `training_records`: `id`, `source_student_id`, `student_name`, `department`, `attendance`, `internal_marks`, `assignment_marks`, `quiz_marks`, `previous_marks`, `actual_final_marks`, `source_type` (`synthetic` | `historical`), `created_at` (kept separate from new prediction records)
- `predictions`: `id`, `student_id` (FK, nullable), `attendance`, `internal_marks`, `assignment_marks`, `quiz_marks`, `previous_marks`, `predicted_marks`, `performance_category`, `model_version`, `is_demo_prediction`, `created_at`
- `upload_history`: `id`, `filename`, `upload_type`, `total_rows`, `successful_rows`, `failed_rows`, `upload_date`
- `model_history`: `id`, `model_version` (unique), `algorithm`, `dataset_type`, `training_records`, `test_records`, `mae`, `mse`, `rmse`, `r2_score`, `intercept`, `coefficients_json`, `model_path`, `trained_at`, `is_active`
- `app_settings`: `key`, `value`, `updated_at`

## 10. API Documentation

| Group | Method & Endpoint | Description |
| :--- | :--- | :--- |
| Auth | `GET /api/auth/setup-status` | Check whether initial lecturer setup is needed |
| Auth | `POST /api/auth/setup` | One-time secure lecturer account creation |
| Auth | `POST /api/auth/login` | Lecturer login (session cookie) |
| Auth | `POST /api/auth/logout` | Lecturer logout |
| Auth | `GET /api/auth/me` | Current authenticated lecturer details |
| Students | `GET /api/students` | Paginated, searchable, filterable, sortable student list |
| Students | `POST /api/students` | Create student + academic record (+ auto-predict if model active) |
| Students | `GET/PUT/DELETE /api/students/:id` | Student profile, update, or delete |
| Uploads | `GET /api/uploads/template` | Download `.csv` or `.xlsx` sample template |
| Uploads | `POST /api/uploads/preview` | Validate CSV/XLSX and stage valid rows with row-wise error report |
| Uploads | `POST /api/uploads` | Commit previewed token or direct multipart CSV/XLSX upload |
| Uploads | `GET /api/uploads/history` | Recent upload audit log |
| Predictions | `POST /api/predictions/predict` | Compute & save predicted final marks (0–100) |
| Predictions | `GET /api/predictions` / `/:id` | List saved predictions or inspect one |
| Predictions | `GET/PUT /api/predictions/settings` | Configure passing threshold & category boundaries |
| Analytics | `GET /api/analytics/overview` | Dashboard KPIs, active model, and recent activity |
| Analytics | `GET /api/analytics/performance` | Scatter datasets, intervention list, semester/section comparisons |
| Analytics | `GET /api/analytics/distribution` | Score bucket histogram & performance category counts |
| ML Model | `POST /api/model/train` | Train Multiple Linear Regression (`historical` or `synthetic`) |
| ML Model | `POST /api/model/synthetic-dataset` | Generate reproducible synthetic demo training dataset |
| ML Model | `POST /api/model/predict-all` | Batch-predict all enrolled students with active model |
| ML Model | `GET /api/model/status` | Active model status, dataset counts, training history |
| ML Model | `GET /api/model/metrics` | MAE, MSE, RMSE, R² and metric explanations |
| ML Model | `GET /api/model/equation` | Symbolic & fitted equation with variable coefficients |
| Reports | `GET /api/reports/students/:id` | Individual student report (`format=pdf|csv|json`) |
| Reports | `GET /api/reports/class` | Filtered class/semester/section report (`format=pdf|csv|json`) |

## 11. Dataset Format

CSV and Excel (`.xlsx`) uploads expect the following columns:

`student_id`, `student_name`, `department`, `branch`, `semester`, `section`, `attendance`, `internal_marks`, `assignment_marks`, `quiz_marks`, `previous_marks`, `final_marks`

- For **New Student Academic Records**, `final_marks` is optional.
- For **Historical Training Datasets**, `final_marks` is required and rows are stored in `training_records`, separate from active prediction rosters.

## 12. Installation & Running Instructions

- **Auth & Access Control:** Public `/login` accepts **Sign In only** (public registration is disabled). Only a **Head** user (`role='head'`) can create or remove lecturer accounts via **Manage Lecturers** (`/lecturers`). Bootstrap the initial Head account via `HEAD_LECTURER_NAME`, `HEAD_LECTURER_EMAIL`, and `HEAD_LECTURER_PASSWORD` environment variables (or locally via `cd backend && .venv/bin/python create_head.py`).

### Backend Setup

```bash
cd backend
cp .env.example .env
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python run.py
```

The Flask API runs on `http://127.0.0.1:5001`.

### Frontend Setup

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

The React UI runs on `http://localhost:5173`. On first visit, complete the **First-Time Lecturer Setup** form to create your lecturer credentials (no default password is hardcoded).

## 13. Model Training Procedure & Evaluation Metrics

1. Navigate to **ML Model & Equation** (`/model`).
2. Either upload >= 15 historical records with `final_marks` (via **Bulk Upload -> Historical Training Dataset**) and click **Train Model on Historical Records**, OR click **Generate Synthetic Dataset & Train Demo Model** for initial demonstration (clearly badged `DEMO MODEL`).
3. Data is split reproducibly (`80%` train / `20%` test, `random_state=42`). Imputation is fit solely on the training split.
4. Evaluation metrics reported on the held-out test set:
   - **MAE (Mean Absolute Error):** Average magnitude of error in final marks.
   - **MSE (Mean Squared Error):** Mean squared residual error.
   - **RMSE (Root Mean Squared Error):** Error spread in the 0–100 marks unit.
   - **$R^2$ Score:** Proportion of variance in final examination marks explained by the model (not a classification accuracy percentage).

## 14. Testing & Verified Results

Run the automated backend test suite:

```bash
cd backend
.venv/bin/python -m pytest -v
```

Run the production frontend build check:

```bash
cd frontend
npm run build
```

### Observed Verification Results

- **Backend Integration Suite (`pytest`):** 8/8 tests passed (`test_auth.py`, `test_students.py`, `test_uploads.py`, `test_ml_predictions.py`, `test_analytics_reports.py`), covering unauthorized API blocking (`401`), one-time lecturer setup, login/logout, duplicate student ID rejection (`409`), CSV & Excel `.xlsx` preview/validation/commit, invalid file rejection, Multiple Linear Regression training (both synthetic demo and historical production datasets), prediction clamping `[0, 100]`, analytics endpoints, and PDF/CSV report generation.
- **Frontend Production Build (`vite build`):** Completed cleanly with 0 build errors (`dist/` bundle generated).
- **Live End-to-End Browser Verification:** Verified First-Time Lecturer Setup, synthetic dataset generation & demo model training, learned equation & metrics rendering, manual student creation, individual prediction workflow, live dashboard KPIs & Recharts visualizations, class analytics, report previews, logout, invalid login error handling, and re-authentication.

## 15. Deployment Preparation

- **Render Blueprint (One-Click Full-Stack Deploy):** Includes [render.yaml](render.yaml) which builds `frontend/dist`, installs Python dependencies, runs Gunicorn (`backend/Procfile`), enables `SERVE_FRONTEND=true`, and sets `AUTO_SEED_DEMO=true` so the deployed app starts with a trained `DEMO MODEL` and 25 sample student records (while keeping **First-Time Lecturer Setup** active with zero hardcoded passwords).
- **Manual Demo Seed Script:** Run `cd backend && .venv/bin/python seed_demo.py` to populate synthetic training data, train the demo model, and import `sample_data/sample_students.csv`.
- **Frontend:** Build static assets with `cd frontend && npm run build` (`dist/`) and serve via Nginx, CDN, or Flask static hosting (`SERVE_FRONTEND=true`).
- **Backend:** Run with Gunicorn (`cd backend && .venv/bin/gunicorn -w 2 -b 0.0.0.0:5001 "app:create_app('production')"`). Set a strong `SECRET_KEY`, `FLASK_ENV=production`, `SESSION_COOKIE_SECURE=true` (behind HTTPS), and explicit `CORS_ORIGINS`.
- **Database Migration Option:** SQLite is ideal for single-instance college department deployments. For multi-worker or multi-instance cloud deployments, update `DATABASE_URL` to PostgreSQL (e.g., `postgresql+psycopg2://...`) and manage schema migrations with Flask-Migrate / Alembic.
- **Model Files:** Serialized `.joblib` models in `backend/models_store/` should reside on persistent shared volume storage in multi-instance setups.

## 16. Limitations & Future Enhancements

### Limitations
- Multiple Linear Regression assumes an approximately linear relationship between continuous assessments and final examination marks.
- Predictions generated with the synthetic demonstration dataset (`DEMO MODEL`) must not be used for real academic decisions until retrained on institutional historical data.
- SQLite is single-writer and best suited for single-instance deployments.

### Future Enhancements
- Cross-validation and regularized regression comparison (Ridge / Lasso) for collinear continuous scores.
- Multi-semester longitudinal student trajectory tracking.
- Automated email/SMS early-warning alerts for faculty mentors.

---

## 17. BTech 2nd-Year Equation Modelling Project Report Outline

1. **Title Page & Certificate** — *Student Performance Analytics: Final Marks Prediction using Multiple Linear Regression*
2. **Abstract** — Problem overview, mathematical formulation, dataset design, and evaluation summary.
3. **Chapter 1: Introduction** — Background, motivation, problem statement, objectives, and scope.
4. **Chapter 2: Literature & Existing System Analysis** — Limitations of manual grading sheets and motivation for statistical modelling.
5. **Chapter 3: Mathematical Modelling & Equation Derivation** — Dependent/independent variables ($X_1 \dots X_5, Y$), OLS matrix formulation, normal equations derivation, assumptions of linear regression, and evaluation metrics (MAE, MSE, RMSE, $R^2$).
6. **Chapter 4: System Architecture & Database Design** — 3-tier architecture, ER diagram, SQLite schema, REST API specification, and security controls.
7. **Chapter 5: Implementation** — Backend Flask modules, Scikit-learn leakage-free pipeline, CSV/XLSX validation engine, React ERP dashboard, and PDF/CSV reporting.
8. **Chapter 6: Results, Testing & Discussion** — Learned regression equation coefficients, residual/error analysis, test cases, and screenshots.
9. **Chapter 7: Conclusion, Limitations & Future Scope** — Summary of findings and roadmap.
10. **References & Appendix** — Scikit-learn documentation, sample dataset schema, and API reference.
