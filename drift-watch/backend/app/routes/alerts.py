from fastapi import APIRouter, Depends, HTTPException, Header
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc, update
from app.db import get_db
from app.models.tables import Alert
from app.schemas.schemas import AlertResponse
from app.core.config import settings
import uuid
from datetime import datetime
from typing import List, Optional

router = APIRouter()

async def verify_api_key(x_api_key: str = Header(...)):
    if x_api_key != settings.API_KEY:
        raise HTTPException(status_code=403, detail="Invalid API Key")

@router.get("/{model_id}", response_model=List[AlertResponse])
async def get_alerts(model_id: uuid.UUID, resolved: bool = False, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Alert)
        .where(Alert.model_id == model_id)
        .where(Alert.resolved == resolved)
        .order_by(desc(Alert.triggered_at))
    )
    return result.scalars().all()

@router.patch("/{alert_id}/resolve", dependencies=[Depends(verify_api_key)])
async def resolve_alert(alert_id: uuid.UUID, db: AsyncSession = Depends(get_db)):
    q = update(Alert).where(Alert.id == alert_id).values(resolved=True, resolved_at=datetime.now())
    await db.execute(q)
    await db.commit()
    return {"status": "resolved"}
