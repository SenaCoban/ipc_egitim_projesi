"""Team entity"""

from typing import Optional, List
from sqlalchemy import Column, Integer, Sequence
from sqlmodel import SQLModel, Field, Relationship


class Team(SQLModel, table=True):
    """Team model"""

    id: int | None = Field(
        default=None,
        sa_column=Column(Integer, Sequence("TEAM_ID_SEQ"), primary_key=True),
    )
    name: str = Field(index=True, max_length=255)
    headquarters: Optional[str] = Field(default=None, max_length=255)  # Orijinal alandaki veriyi bozmamak için koruduk
    description: Optional[str] = Field(default=None, max_length=255)   # İsterlere uygun açıklama alanı
    
    
    department_id: int = Field(foreign_key="department.id", index=True)

    inka_ekip_id: int | None = Field(default=None, index=True, unique=True)

    department: Optional["Department"] = Relationship(back_populates="teams")
    users: List["User"] = Relationship(back_populates="team")
