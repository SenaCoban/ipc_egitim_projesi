from app.core.database import sync_engine
from sqlmodel import Session, text

with Session(sync_engine) as s:
    print(s.exec(text("SELECT * FROM team")).all())
    print(s.exec(text("SELECT * FROM user")).all())