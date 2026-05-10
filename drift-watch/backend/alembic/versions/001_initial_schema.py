"""initial_schema

Revision ID: 001
Revises: 
Create Date: 2024-05-06

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = '001'
down_revision = None
branch_labels = None
depends_on = None

def upgrade():
    # Enable UUID extension
    op.execute('CREATE EXTENSION IF NOT EXISTS "pgcrypto"')

    # Models Table
    op.create_table(
        'models',
        sa.Column('id', postgresql.UUID(as_uuid=True), server_default=sa.text('gen_random_uuid()'), nullable=False),
        sa.Column('name', sa.String(length=255), nullable=False),
        sa.Column('version', sa.String(length=50), server_default='1.0.0', nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('is_active', sa.Boolean(), server_default='true', nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.PrimaryKeyConstraint('id')
    )

    # Performance Metrics Table
    op.create_table(
        'performance_metrics',
        sa.Column('id', postgresql.UUID(as_uuid=True), server_default=sa.text('gen_random_uuid()'), nullable=False),
        sa.Column('model_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('accuracy', sa.Float(), nullable=False),
        sa.Column('precision', sa.Float(), nullable=False),
        sa.Column('recall', sa.Float(), nullable=False),
        sa.Column('f1_score', sa.Float(), nullable=False),
        sa.Column('sample_count', sa.Integer(), server_default='0', nullable=False),
        sa.Column('recorded_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['model_id'], ['models.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
    )

    # Drift Logs Table
    op.create_table(
        'drift_logs',
        sa.Column('id', postgresql.UUID(as_uuid=True), server_default=sa.text('gen_random_uuid()'), nullable=False),
        sa.Column('model_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('feature_name', sa.String(length=255), nullable=False),
        sa.Column('ks_statistic', sa.Float(), nullable=False),
        sa.Column('ks_pvalue', sa.Float(), nullable=False),
        sa.Column('psi_score', sa.Float(), nullable=False),
        sa.Column('drift_detected', sa.Boolean(), nullable=False),
        sa.Column('data_points', sa.Integer(), nullable=False),
        sa.Column('recorded_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['model_id'], ['models.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
    )

    # Alerts Table
    op.create_table(
        'alerts',
        sa.Column('id', postgresql.UUID(as_uuid=True), server_default=sa.text('gen_random_uuid()'), nullable=False),
        sa.Column('model_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('alert_type', sa.String(length=50), nullable=False),
        sa.Column('severity', sa.String(length=20), nullable=False),
        sa.Column('message', sa.Text(), nullable=False),
        sa.Column('metadata', postgresql.JSONB(astext_type=sa.Text()), server_default=sa.text("'{}'::jsonb"), nullable=False),
        sa.Column('resolved', sa.Boolean(), server_default='false', nullable=False),
        sa.Column('triggered_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('resolved_at', sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(['model_id'], ['models.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
    )

    # Accuracy Alert Trigger
    op.execute("""
    CREATE OR REPLACE FUNCTION check_accuracy_alert()
    RETURNS TRIGGER AS $$
    BEGIN
        IF NEW.accuracy < 0.80 THEN
            INSERT INTO alerts (model_id, alert_type, severity, message, metadata)
            VALUES (
                NEW.model_id,
                'accuracy_drop',
                CASE WHEN NEW.accuracy < 0.60 THEN 'critical' ELSE 'warning' END,
                FORMAT('Accuracy dropped to %.1f%% (threshold: 80%%)', NEW.accuracy * 100),
                jsonb_build_object('accuracy', NEW.accuracy, 'f1_score', NEW.f1_score, 'metric_id', NEW.id)
            );
        ELSIF NEW.accuracy >= 0.80 THEN
            UPDATE alerts SET resolved = true, resolved_at = NOW()
            WHERE model_id = NEW.model_id 
              AND alert_type = 'accuracy_drop' 
              AND resolved = false;
        END IF;
        RETURN NEW;
    END;
    $$ LANGUAGE plpgsql;
    """)

    op.execute("""
    CREATE TRIGGER accuracy_alert_trigger
    AFTER INSERT ON performance_metrics
    FOR EACH ROW EXECUTE FUNCTION check_accuracy_alert();
    """)

def downgrade():
    op.execute("DROP TRIGGER IF EXISTS accuracy_alert_trigger ON performance_metrics")
    op.execute("DROP FUNCTION IF EXISTS check_accuracy_alert")
    op.drop_table('alerts')
    op.drop_table('drift_logs')
    op.drop_table('performance_metrics')
    op.drop_table('models')
