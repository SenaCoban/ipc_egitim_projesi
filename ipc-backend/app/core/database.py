"""Database connection"""

import logging
from typing import AsyncGenerator
from sqlalchemy import func, or_, text
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker
from sqlmodel.ext.asyncio.session import AsyncSession
from sqlmodel import SQLModel, Session, create_engine, select
from .config import settings
from .security import get_hash

# Ensure all table models are imported so SQLModel metadata is complete.
from app.models.department import Department
from app.models.team import Team
from app.models.user import User
from app.models.training import Training
from app.models.training_history import TrainingHistory
from app.models.notification_read_state import NotificationReadState

logger = logging.getLogger(__name__)

# Create engines only; do not connect during module import.
sync_engine = create_engine(settings.ORACLE_SYNC_URL, echo=True)

# Step 1: Create async engine with pool configuration to prevent deadlocks
async_engine = create_async_engine(
    "oracle+oracledb://IK:121212@192.168.250.37:1521/?service_name=INKATEST",
    echo=settings.DEBUG,
    pool_pre_ping=True
)

# APEX Veritabanı için Ek Motorlar (Multi-DB Bağlantısı)
apex_sync_engine = create_engine(settings.APEX_DATABASE_URL, echo=True)

apex_async_engine = create_async_engine(
    settings.APEX_DATABASE_URL,
    echo=settings.DEBUG,
    pool_pre_ping=True
)

ORACLE_ID_SEQUENCES = (
    ("DEPARTMENT_ID_SEQ", "department", "id"),
    ("TEAM_ID_SEQ", "team", "id"),
    ("USER_ID_SEQ", '"user"', "id"),
    ("TRAINING_ID_SEQ", "training", "id"),
    ("TRAINING_HISTORY_ID_SEQ", "traininghistory", "id"),
    ("NOTIFICATION_READ_STATE_ID_SEQ", "notification_read_state", "id"),
)


def _ensure_oracle_id_sequences() -> None:
    """Create or advance Oracle sequences used by integer primary keys."""
    if sync_engine.dialect.name != "oracle":
        return

    with sync_engine.begin() as connection:
        for sequence_name, table_name, column_name in ORACLE_ID_SEQUENCES:
            next_id = connection.execute(
                text(f"SELECT NVL(MAX({column_name}), 0) + 1 FROM {table_name}")
            ).scalar_one()
            next_id = int(next_id)

            sequence_last_number = connection.execute(
                text(
                    "SELECT last_number "
                    "FROM user_sequences "
                    "WHERE sequence_name = :sequence_name"
                ),
                {"sequence_name": sequence_name.upper()},
            ).scalar_one_or_none()

            if sequence_last_number is None:
                connection.execute(
                    text(
                        f"CREATE SEQUENCE {sequence_name} "
                        f"START WITH {next_id} INCREMENT BY 1 NOCACHE"
                    )
                )
                continue

            if int(sequence_last_number) >= next_id:
                continue

            current_sequence_value = int(
                connection.execute(
                    text(f"SELECT {sequence_name}.NEXTVAL FROM dual")
                ).scalar_one()
            )
            if current_sequence_value >= next_id:
                continue

            increment_by = next_id - current_sequence_value
            connection.execute(
                text(f"ALTER SEQUENCE {sequence_name} INCREMENT BY {increment_by}")
            )
            connection.execute(text(f"SELECT {sequence_name}.NEXTVAL FROM dual"))
            connection.execute(text(f"ALTER SEQUENCE {sequence_name} INCREMENT BY 1"))


def _ensure_training_created_at_column() -> None:
    """Add the planned-date timestamp column to existing Oracle training tables."""
    if sync_engine.dialect.name != "oracle":
        return

    with sync_engine.begin() as connection:
        column_exists = connection.execute(
            text(
                "SELECT COUNT(*) "
                "FROM user_tab_columns "
                "WHERE table_name = 'TRAINING' AND column_name = 'CREATED_AT'"
            )
        ).scalar_one()

        if int(column_exists) == 0:
            connection.execute(
                text(
                    "ALTER TABLE training "
                    "ADD created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NULL"
                )
            )

        connection.execute(
            text("UPDATE training SET created_at = CURRENT_TIMESTAMP WHERE created_at IS NULL")
        )


def _seed_manager2_user() -> None:
    """Create the frontend integration test manager user when it is missing."""
    if not settings.SEED_MANAGER2_USER:
        return

    identifier = "manager2@ipc.com"
    with Session(sync_engine) as session:
        existing_user = session.exec(
            select(User).where(
                or_(
                    func.lower(User.email) == identifier,
                    func.lower(User.username) == identifier,
                )
            )
        ).first()

        if existing_user:
            changed = False
            if existing_user.is_active != 1:
                existing_user.is_active = True
                changed = True
            if not existing_user.hashed_password:
                existing_user.hashed_password = get_hash(settings.SEED_MANAGER2_PASSWORD)
                changed = True
            if changed:
                session.add(existing_user)
                session.commit()
                logger.info("Updated bootstrap user %s", identifier)
            return

        session.add(
            User(
                name="Manager",
                surname="Two",
                ad_soyad="Manager Two",
                unvan="BT Yöneticisi",
                username=identifier,
                email=identifier,
                hashed_password=get_hash(settings.SEED_MANAGER2_PASSWORD),
                is_active=True,
                team_id=None,
            )
        )
        session.commit()
        logger.info("Created bootstrap user %s", identifier)


def init_db() -> None:
    """Create database tables against the configured sync engine."""
    SQLModel.metadata.create_all(sync_engine)
    _ensure_oracle_id_sequences()
    _ensure_training_created_at_column()
    _seed_manager2_user()

# Step 2: Set up async session maker for main DB
async_session = async_sessionmaker(bind=async_engine, class_=AsyncSession, expire_on_commit=False)

# APEX Async Session maker
apex_async_session = async_sessionmaker(bind=apex_async_engine, class_=AsyncSession, expire_on_commit=False)

async def _get_async_session() -> AsyncGenerator[AsyncSession, None]:
    """Provide a transactional async database session scope for main DB."""
    async with async_session() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise

async def _get_apex_async_session() -> AsyncGenerator[AsyncSession, None]:
    """Provide a transactional async database session scope for APEX DB."""
    async with apex_async_session() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise