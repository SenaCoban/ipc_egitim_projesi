"""Core exceptions that can be reused across the application."""

from fastapi import HTTPException, status


def credentials_exception() -> HTTPException:
    """Exception for invalid JWT credentials."""
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )


def userid_not_found_exception() -> HTTPException:
    """Exception when user_id is missing from JWT payload."""
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="user_id not found",
        headers={"WWW-Authenticate": "Bearer"},
    )


def user_not_found_exception() -> HTTPException:
    """Exception when user is not found in database."""
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="User not found",
        headers={"WWW-Authenticate": "Bearer"},
    )


def user_not_authorized_exception() -> HTTPException:
    """Exception when user does not have the required role."""
    return HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="User not authorized",
    )


def email_exists_exception() -> HTTPException:
    """Exception when email already exists in database."""
    return HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Email already exists",
    )


def user_creation_exception() -> HTTPException:
    """Exception when user could not be created in database."""
    return HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="User not created, try again!",
    )
