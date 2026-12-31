from fastapi import APIRouter, File, HTTPException, UploadFile

from ...schemas.prediction import AnalysisResponse
from ...services.model_service import get_model_service
from ...services.prediction_service import analyze_files


router = APIRouter(tags=["prediction"])


@router.post("/analyze", response_model=None)
async def analyze(files: list[UploadFile] = File(..., alias="file")) -> AnalysisResponse:
    try:
        return await analyze_files(files, get_model_service())
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    except RuntimeError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error