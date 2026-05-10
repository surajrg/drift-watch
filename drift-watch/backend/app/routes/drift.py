from fastapi import APIRouter, Depends, HTTPException, Header
from sqlalchemy.ext.asyncio import AsyncSession
from app.db import get_db
from app.models.tables import DriftLog, Alert
from app.schemas.schemas import DriftRequest, DriftResponse
from app.services.drift_engine import calculate_drift
from app.core.config import settings
import uuid

router = APIRouter()

async def verify_api_key(x_api_key: str = Header(...)):
    if x_api_key != settings.API_KEY:
        raise HTTPException(status_code=403, detail="Invalid API Key")

@router.post("/check", response_model=DriftResponse, dependencies=[Depends(verify_api_key)])
async def check_drift(drift_in: DriftRequest, db: AsyncSession = Depends(get_db)):
    # Run engine
    result = calculate_drift(drift_in.training_data, drift_in.live_data)
    
    # Save log
    db_log = DriftLog(
        model_id=drift_in.model_id,
        feature_name=drift_in.feature_name,
        ks_statistic=result["ks_statistic"],
        ks_pvalue=result["ks_pvalue"],
        psi_score=result["psi_score"],
        drift_detected=result["drift_detected"],
        data_points=result["data_points"]
    )
    db.add(db_log)
    
    # Create alert if drifted
    if result["drift_detected"]:
        new_alert = Alert(
            model_id=drift_in.model_id,
            alert_type="drift_detected",
            severity=result["severity"],
            message=f"Drift detected in feature '{drift_in.feature_name}' (Score: {result['drift_score']:.2f})",
            metadata_json=result
        )
        db.add(new_alert)
        
    await db.commit()
    return result
