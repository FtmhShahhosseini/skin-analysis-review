import io

import numpy as np
from PIL import Image


def prepare_image(contents: bytes, image_size: tuple[int, int]) -> np.ndarray:
    try:
        image = Image.open(io.BytesIO(contents)).convert("RGB")
    except Exception as error:
        raise ValueError("Please upload a valid image file.") from error
    image = image.resize(image_size)
    return np.expand_dims(np.asarray(image, dtype=np.float32) / 255.0, axis=0)