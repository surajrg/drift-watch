from fastapi import APIRouter, Depends, HTTPException, Header
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc
from app.db import get_db
from app.models.tables import PerformanceMetric, Model
from app.schemas.schemas import MetricIngest, MetricResponse
from app.core.config import settings
import uuid
from typing import List

router = APIRouter()

async def verify_api_key(x_api_key: str = Header(...)):
    if x_api_key != settings.API_KEY:
        raise HTTPException(status_code=403, detail="Invalid API Key")

@router.post("/ingest", response_model=MetricResponse, dependencies=[Depends(verify_api_key)])
async def ingest_metrics(metric_in: MetricIngest, db: AsyncSession = Depends(get_db)):
    # Verify model exists
    model_check = await db.execute(select(Model).where(Model.id == metric_in.model_id))
    if not model_check.scalar_one_or_none():
         raise HTTPException(status_code=404, detail="Model not found")
         
    db_metric = PerformanceMetric(**metric_in.model_dump())
    db.add(db_metric)
    await db.commit()
    await db.refresh(db_metric)
    return db_metric

@router.get("/{model_id}", response_model=List[MetricResponse])
async def get_metrics(model_id: uuid.UUID, limit: int = 50, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(PerformanceMetric)
        .where(PerformanceMetric.model_id == model_id)
        .order_by(desc(PerformanceMetric.recorded_at))
        .limit(limit)
    )
    return result.scalars().all()
