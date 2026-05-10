from fastapi import APIRouter, Depends, HTTPException, Header
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update
from app.db import get_db
from app.models.tables import Model, Alert, PerformanceMetric
from app.schemas.schemas import ModelCreate, ModelResponse
from app.core.config import settings
import uuid
from typing import List

router = APIRouter()

async def verify_api_key(x_api_key: str = Header(...)):
    if x_api_key != settings.API_KEY:
        raise HTTPException(status_code=403, detail="Invalid API Key")

@router.get("/", response_model=List[ModelResponse])
async def get_models(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Model).where(Model.is_active == True))
    return result.scalars().all()

@router.post("/", response_model=ModelResponse, dependencies=[Depends(verify_api_key)])
async def create_model(model_in: ModelCreate, db: AsyncSession = Depends(get_db)):
    db_model = Model(**model_in.model_dump())
    db.add(db_model)
    await db.commit()
    await db.refresh(db_model)
    return db_model

@router.post("/retrain/{model_id}", dependencies=[Depends(verify_api_key)])
async def retrain_model(model_id: uuid.UUID, db: AsyncSession = Depends(get_db)):
    # 1. Get current model
    result = await db.execute(select(Model).where(Model.id == model_id))
    model = result.scalar_one_or_none()
    if not model:
        raise HTTPException(status_code=404, detail="Model not found")
    
    # 2. Increment version (simulation)
    parts = model.version.split(".")
    try:
        parts[-1] = str(int(parts[-1]) + 1)
    except:
        parts.append("1")
    new_version = ".".join(parts)
    model.version = new_version
    
    # 3. Add high performance metrics
    new_metric = PerformanceMetric(
        model_id=model_id,
        accuracy=0.96,
        precision=0.95,
        recall=0.94,
        f1_score=0.95,
        sample_count=5000
    )
    db.add(new_metric)
    
    # 4. Add recovery alert
    new_alert = Alert(
        model_id=model_id,
        alert_type="recovery",
        severity="info",
        message=f"Model retrained to version {new_version}. Performance recovered.",
        metadata_json={"version": new_version}
    )
    db.add(new_alert)
    
    await db.commit()
    return {"message": "Retrain simulation complete", "new_version": new_version}
