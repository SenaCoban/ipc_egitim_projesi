"""Department repository implementation."""

from app.repositories.base_repository import BaseRepository
from app.models.department import Department
from app.schemas.department.department_create import DepartmentCreate
from app.schemas.department.department_create import DepartmentCreate as DepartmentUpdate


class DepartmentRepository(BaseRepository[Department, DepartmentCreate, DepartmentUpdate]):
    """Handles specific database operations for Departments."""
    pass