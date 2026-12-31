# Dermalyst AI Skin Analyzer

Dermalyst is an image-based skincare guidance application. It combines a TensorFlow model with a FastAPI backend and a Vite + React frontend.

The web app accepts one, two, or three skin images. When multiple images are provided, the backend runs inference on every image, averages the class probabilities, and generates one combined report with health scores and an AM/PM routine.

> This application provides skincare guidance only. It is not a medical diagnosis. Persistent or concerning skin changes should be assessed by a qualified dermatologist.

## What is included

The exported model is already included, so users can run the web application without downloading the dataset or retraining anything.

The notebooks and dataset are included for training, evaluation, and experimentation. They are not required for normal web-app usage.

## Requirements

- Python 3.11 or 3.12. TensorFlow is not supported by this project on Python 3.14.
- Node.js 18 or newer with npm.
- Git, if cloning from a repository.
- Windows, macOS, or Linux.

## Docker deployment

Docker Compose runs the TensorFlow API and the production frontend as separate containers. Nginx serves the frontend and proxies `/api` requests to FastAPI, so the browser does not need a public backend URL.

From the project root, start the deployment with:

```powershell
docker compose up --build -d
```

Open `http://localhost` after the containers start. Check the API directly with:

```powershell
curl.exe http://localhost/api/health
```

Stop the deployment with:

```powershell
docker compose down
```

The backend image includes the exported model and can be large because it installs TensorFlow. For a remote server, expose port `80` through the server or reverse proxy and keep the backend service private. On Windows, start Docker Desktop with its Linux engine before running the Compose command.

On native Windows, TensorFlow may print a GPU support warning. CPU inference still works. Use WSL2 or a supported TensorFlow GPU setup if GPU acceleration is required.

## Project structure

```text
backend/
  app/                           Layered FastAPI application
    api/routes/                  Health and prediction routes
    core/                        Configuration and logging
    services/                    Image, model, and prediction services
    schemas/                     Typed API response shapes
  requirements.txt               Python dependencies
  __init__.py                    Backend package marker

frontend/
  src/
    components/                  React UI components
    pages/                       Page-level views
    services/analyzerApi.js       API client for image analysis
    App.jsx                      Page state and application orchestration
    index.css                    Visual design system and responsive styles
  public/examples/               Front/left/right capture guide images
  package.json                   Frontend scripts and dependencies
  .env.example                   Optional API URL configuration

models/exported/                 Production artifacts used by the backend
  label_map.json                 Class names, image size, and model metadata
  skin_disease_efficientnet_*.keras
models/checkpoints/              Training checkpoints, not used at runtime

exported_model/                  Original/export archive retained for reference

notebooks/                       Training and analysis notebooks
  skin_disease_cnn.ipynb
  ai_skin_analyzer.ipynb
  notebook_cells.txt

skin_dataset/                    Extracted training/validation/test dataset
checkpoints/                     Training checkpoints
docs/                             Dataset archive and documentation
docs/assets/                     Generated charts and reports
venv/                            Local Python 3.11 environment, ignored by Git
.venv/                           Alternate local environment, ignored by Git
```

## Quick start: Windows PowerShell

Run these commands from the project root.

### 1. Create or activate the Python environment

If the included `venv/` directory is present:

```powershell
.\venv\Scripts\Activate.ps1
```

For a fresh clone without `venv/`, create a Python 3.11 environment:

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
```

If PowerShell blocks activation, run this once for the current user or use the Python executable directly:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

Install backend dependencies:

```powershell
python -m pip install --upgrade pip
python -m pip install -r backend\requirements.txt
```

### 2. Start the backend

Keep this terminal open:

```powershell
python -m uvicorn backend.app:app --reload --port 8000
```

Verify the backend in a browser:

```text
http://localhost:8000/docs
```

### 3. Install and start the frontend

Open a second terminal in the project root:

```powershell
cd frontend
npm install
npm run dev
```

Open the URL printed by Vite, normally:

```text
http://localhost:5173
```

The frontend also works at `http://127.0.0.1:5173`. The backend allows both local origins by default.

## Frontend API configuration

The frontend defaults to `http://localhost:8000`. Only create an environment file when the backend uses another URL:

```powershell
Copy-Item frontend\.env.example frontend\.env
```

Then edit `frontend/.env`:

```text
VITE_API_URL=http://localhost:8000
```

Restart Vite after changing the environment file.

## API endpoints

`GET /health` and `GET /api/health` check that the service is running.

`POST /api/analyze` accepts one to three multipart image fields named `file`:

```powershell
curl.exe -X POST http://localhost:8000/api/analyze `
  -F "file=@front.jpg" `
  -F "file=@left.jpg" `
  -F "file=@right.jpg"
```

The response contains `overall_score`, `sub_scores`, `predicted_condition`, `confidence`, `top_predictions`, `dominant_conditions`, `routine`, and `images_analyzed`.

## Training notebook

Open [notebooks/skin_disease_cnn.ipynb](notebooks/skin_disease_cnn.ipynb) in VS Code or Jupyter after installing the backend and notebook dependencies.

The notebook discovers paths relative to the cloned project. It looks for:

```text
docs/SkinDisease.v1i.multiclass.zip
skin_dataset/
```

You do not need to edit a username or absolute Windows path. If the dataset is stored elsewhere, set an environment variable before opening or running the notebook:

```powershell
$env:SKIN_DATASET_ZIP = "D:\datasets\SkinDisease.v1i.multiclass.zip"
$env:SKIN_DATASET_DIR = "D:\datasets\skin_dataset"
```

If `skin_dataset/` already exists, the ZIP is not needed. If neither the extracted dataset nor a ZIP can be found, the notebook stops with a clear error.

### Google Colab

Colab cannot access files on a user's local Windows drive. Upload the ZIP to the Colab session or mount Google Drive, then set `SKIN_DATASET_ZIP` or `SKIN_DATASET_DIR` to the mounted path. The web application itself is intended to run locally; the notebook is the training workflow.

## Validation commands

Backend syntax check:

```powershell
python -m compileall -q backend
python -m unittest discover -s backend\tests -v
```

Frontend production build:

```powershell
cd frontend
npm run build
```

## Troubleshooting

**`python` is not Python 3.11 or 3.12**

Recreate the environment with `py -3.11 -m venv .venv`, activate it, and reinstall `backend\requirements.txt`.

**`Failed to fetch` in the browser**

Confirm that the backend is running on port 8000, the frontend is running on port 5173, and refresh the page after starting both services. The backend CORS configuration allows `localhost` and `127.0.0.1`.

**Model file not found**

Confirm that `models/exported/skin_disease_efficientnet_20260908_195942.keras` and `models/exported/label_map.json` exist. The web app requires these production artifacts; the training notebook can create new exports.

**Port already in use**

Start the backend on another port and set `VITE_API_URL` to match it:

```powershell
python -m uvicorn backend.app:app --reload --port 8001
```

```text
VITE_API_URL=http://localhost:8001
```

## Privacy and image handling

Uploaded images are processed in memory by the API and are not intentionally saved by this application. Do not upload images containing information you do not have permission to process.
"# skin_analyzer" 
