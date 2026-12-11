from sqlalchemy import create_engine, Column, Integer, String, Float, DateTime, Text, JSON
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
from datetime import datetime
from app.config import DATABASE_URL, WRITABLE_DATA_DIR

WRITABLE_DATA_DIR.mkdir(parents=True, exist_ok=True)

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


class DatasetVersion(Base):
    __tablename__ = "dataset_versions"
    id = Column(Integer, primary_key=True)
    version = Column(Integer, nullable=False)
    dataset_type = Column(String, nullable=False)  # crop, soil, weather
    filename = Column(String)
    row_count = Column(Integer)
    columns = Column(Text)  # JSON list
    file_hash = Column(String)
    uploaded_at = Column(DateTime, default=datetime.utcnow)
    notes = Column(Text)


class ModelRun(Base):
    __tablename__ = "model_runs"
    id = Column(Integer, primary_key=True)
    version = Column(Integer, nullable=False)
    dataset_version = Column(Integer)
    algorithm = Column(String)
    hyperparameters = Column(Text)  # JSON
    train_years = Column(Text)      # JSON list
    val_years = Column(Text)
    test_years = Column(Text)
    mae = Column(Float)
    rmse = Column(Float)
    r2 = Column(Float)
    mape = Column(Float)
    features_used = Column(Text)    # JSON list
    model_path = Column(String)
    created_at = Column(DateTime, default=datetime.utcnow)
    random_seed = Column(Integer)
    is_best = Column(Integer, default=0)


class CachedAnalytics(Base):
    __tablename__ = "cached_analytics"
    id = Column(Integer, primary_key=True)
    cache_key = Column(String, unique=True)
    data = Column(Text)  # JSON
    created_at = Column(DateTime, default=datetime.utcnow)


def init_db():
    Base.metadata.create_all(bind=engine)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
