import uuid
from datetime import datetime
from typing import Optional
from sqlalchemy import String, Float, Boolean, ForeignKey, Text, JSON, DateTime, text, Integer
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship

class Base(DeclarativeBase):
    pass

class Model(Base):
    __tablename__ = "models"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, server_default=text("gen_random_uuid()"))
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    version: Mapped[str] = mapped_column(String(50), nullable=False, server_default="1.0.0")
    description: Mapped[Optional[str]] = mapped_column(Text)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("now()"))

    metrics: Mapped[list["PerformanceMetric"]] = relationship(back_populates="model", cascade="all, delete-orphan")
    drift_logs: Mapped[list["DriftLog"]] = relationship(back_populates="model", cascade="all, delete-orphan")
    alerts: Mapped[list["Alert"]] = relationship(back_populates="model", cascade="all, delete-orphan")

class PerformanceMetric(Base):
    __tablename__ = "performance_metrics"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, server_default=text("gen_random_uuid()"))
    model_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("models.id", on_delete="CASCADE"))
    accuracy: Mapped[float] = mapped_column(Float, nullable=False)
    precision: Mapped[float] = mapped_column(Float, nullable=False)
    recall: Mapped[float] = mapped_column(Float, nullable=False)
    f1_score: Mapped[float] = mapped_column(Float, nullable=False)
    sample_count: Mapped[int] = mapped_column(Integer, default=0)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("now()"))

    model: Mapped["Model"] = relationship(back_populates="metrics")

class DriftLog(Base):
    __tablename__ = "drift_logs"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, server_default=text("gen_random_uuid()"))
    model_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("models.id", on_delete="CASCADE"))
    feature_name: Mapped[str] = mapped_column(String(255), nullable=False)
    ks_statistic: Mapped[float] = mapped_column(Float, nullable=False)
    ks_pvalue: Mapped[float] = mapped_column(Float, nullable=False)
    psi_score: Mapped[float] = mapped_column(Float, nullable=False)
    drift_detected: Mapped[bool] = mapped_column(Boolean, nullable=False)
    data_points: Mapped[int] = mapped_column(Integer, nullable=False)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("now()"))

    model: Mapped["Model"] = relationship(back_populates="drift_logs")

class Alert(Base):
    __tablename__ = "alerts"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, server_default=text("gen_random_uuid()"))
    model_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("models.id", on_delete="CASCADE"))
    alert_type: Mapped[str] = mapped_column(String(50), nullable=False) # 'accuracy_drop' | 'drift_detected'
    severity: Mapped[str] = mapped_column(String(20), nullable=False) # 'critical' | 'warning' | 'info'
    message: Mapped[str] = mapped_column(Text, nullable=False)
    metadata_json: Mapped[dict] = mapped_column("metadata", JSONB, server_default=text("'{}'::jsonb"))
    resolved: Mapped[bool] = mapped_column(Boolean, default=False)
    triggered_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("now()"))
    resolved_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))

    model: Mapped["Model"] = relationship(back_populates="alerts")
