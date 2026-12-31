
import os
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[3]

DEFAULT_MODEL_PATH = (
    PROJECT_ROOT
    / "exported_model"
    / "saved_model_20260908_195942"
)

DEFAULT_LABEL_MAP_PATH = (
    PROJECT_ROOT
    / "exported_model"
    / "label_map.json"
)


class Settings:
    def __init__(self) -> None:
        self.model_path = Path(
            os.getenv("MODEL_PATH", str(DEFAULT_MODEL_PATH))
        ).resolve()

        self.label_map_path = Path(
            os.getenv("LABEL_MAP_PATH", str(DEFAULT_LABEL_MAP_PATH))
        ).resolve()

        origins = os.getenv(
                "FRONTEND_ORIGINS",
                "http://localhost:5173,"
                "http://127.0.0.1:5173,"
                "http://192.168.56.1:5173",
            )

        self.frontend_origins = [
            origin.strip().rstrip("/")
            for origin in origins.split(",")
            if origin.strip()
        ]


settings = Settings()
