# Dermalyst Architecture

Dermalyst has two runtime services. The Nginx frontend container serves the Vite build and proxies `/api/` to the private FastAPI container. FastAPI validates uploads, preprocesses images, calls the cached model service, and returns the existing analysis response shape.

```text
Browser -> Nginx frontend :80 -> FastAPI backend :8000 -> models/exported/*.keras
```

The backend package is organized as follows:

- `app/main.py` creates the FastAPI application and middleware.
- `app/api/routes/` contains health and prediction routes.
- `app/services/model_service.py` loads the Keras model lazily once and reads the label map once.
- `app/services/image_service.py` converts uploads into normalized model input.
- `app/services/prediction_service.py` calculates scores and routine guidance.
- `app/core/config.py` resolves model paths and CORS settings from environment variables.

The production inference pair is `models/exported/label_map.json` and `models/exported/skin_disease_efficientnet_20260908_195942.keras`. Training datasets, notebooks, checkpoints, TFLite exports, and SavedModel exports are not required for normal inference.