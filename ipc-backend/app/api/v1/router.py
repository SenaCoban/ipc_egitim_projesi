"""API v1 aggregated router"""

from fastapi import APIRouter

from app.api.v1.endpoints import (
    auth,
    dashboard,
    departments,
    health_check,
    notifications,
    reports,  # <-- ekle
    teams,
    title_training_requirements,
    training,
    training_histories,
    users,
)

api_router = APIRouter()

api_router.include_router(health_check.router, tags=["health"])
api_router.include_router(auth.router, prefix="/auth", tags=["auth"])
api_router.include_router(notifications.router, prefix="/notifications", tags=["notifications"])
api_router.include_router(users.router, prefix="/users", tags=["users"])
api_router.include_router(teams.router, prefix="/teams", tags=["teams"])
api_router.include_router(training.router, prefix="/trainings", tags=["trainings"])
api_router.include_router(
    departments.router,
    prefix="/departments",
    tags=["departments"],
)
api_router.include_router(
    training_histories.router,
    prefix="/training-histories",
    tags=["training-histories"],
)
api_router.include_router(dashboard.router, prefix="/dashboard", tags=["dashboard"])
api_router.include_router(
    title_training_requirements.router,
    prefix="/title-training-requirements",
    tags=["title-training-requirements"],
)
api_router.include_router(reports.router, prefix="/reports", tags=["reports"])  