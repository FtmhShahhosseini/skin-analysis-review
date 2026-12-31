
import json
from functools import lru_cache
from pathlib import Path
from typing import Any

import numpy as np
import tensorflow as tf

from ..core.config import Settings, settings


class ModelService:
    def __init__(self, app_settings: Settings) -> None:
        self.settings = app_settings
        self._model = None
        self._model_type: str | None = None
        self._signature = None

        with self.settings.label_map_path.open(encoding="utf-8") as label_file:
            label_map = json.load(label_file)

        self.class_names: list[str] = label_map["class_names"]
        self.image_size = tuple(label_map.get("img_size", [128, 128]))

    @property
    def model(self) -> Any:
        if self._model is None:
            model_path: Path = self.settings.model_path

            if not model_path.exists():
                raise RuntimeError(
                    f"Model file not found: {model_path}"
                )

            # SavedModel directory (EfficientNetB0)
            if model_path.is_dir():
                self._model = tf.saved_model.load(str(model_path))

                if "serving_default" not in self._model.signatures:
                    raise RuntimeError(
                        "SavedModel does not contain serving_default signature."
                    )

                self._signature = self._model.signatures["serving_default"]
                self._model_type = "saved_model"

            # Keras model file (.keras)
            else:
                self._model = tf.keras.models.load_model(
                    str(model_path),
                    compile=False
                )
                self._model_type = "keras"

        return self._model

    def predict(self, image_batch: np.ndarray) -> np.ndarray:
        model = self.model

        if self._model_type == "saved_model":
            input_name = next(
                iter(self._signature.structured_input_signature[1])
            )

            output = self._signature(
                **{
                    input_name: tf.convert_to_tensor(
                        image_batch,
                        dtype=tf.float32
                    )
                }
            )

            probabilities = next(iter(output.values())).numpy()

        else:
            probabilities = model.predict(image_batch, verbose=0)

        if probabilities.ndim != 2 or probabilities.shape[1] != len(self.class_names):
            raise RuntimeError(
                f"Unexpected model output shape: {probabilities.shape}"
            )

        return probabilities[0]


@lru_cache(maxsize=1)
def get_model_service() -> ModelService:
    return ModelService(settings)
