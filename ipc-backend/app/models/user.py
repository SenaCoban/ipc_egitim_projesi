"""Database model of User class"""

from typing import Optional, List
from sqlalchemy import Column, Integer, Sequence
from sqlmodel import SQLModel, Field, Relationship


class User(SQLModel, table=True):
    """User model"""

    id: int | None = Field(
        default=None,
        sa_column=Column(Integer, Sequence("USER_ID_SEQ"), primary_key=True),
    )
    name: str = Field(max_length=255)
    surname: str = Field(max_length=255)
    ad_soyad: str = Field(index=True, max_length=255)  
    unvan: str = Field(index=True, max_length=255)     
    username: str = Field(unique=True, index=True, max_length=255)
    hashed_password: str = Field(max_length=255)
    email: str = Field(unique=True, index=True, max_length=255)
    is_active: bool = Field(default=True, index=True)  # İşten ayrılan pasif takibi için
    team_id: int | None = Field(default=None, foreign_key="team.id")
    inka_per_id: int | None = Field(default=None, index=True, unique=True)

    team: Optional["Team"] = Relationship(back_populates="users")
    training_histories: List["TrainingHistory"] = Relationship(back_populates="user")
