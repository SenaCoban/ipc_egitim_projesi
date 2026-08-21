"""Healthcheck endpoint"""

from fastapi import APIRouter, status

router = APIRouter()


@router.get("/health", status_code=status.HTTP_200_OK)
async def health_check():
    """
    Checks the health status of the container or service.
    Load balancers and Docker health checks hit this endpoint.
    """
    return {"status": "healthy", "service": "fastapi-backend"}
