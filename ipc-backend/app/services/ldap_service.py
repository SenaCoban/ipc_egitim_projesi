"""LDAP authentication helper."""

from __future__ import annotations

import ssl
from typing import Optional

from app.core.config import settings


class LDAPAuthenticationError(Exception):
    """Raised when LDAP authentication fails or LDAP is not configured."""


def _get_setting(name: str, default: Optional[str] = None) -> Optional[str]:
    value = getattr(settings, name, default)
    if value is None:
        return default
    return str(value).strip()


def _build_user_dn(username: str) -> str:
    user_dn_template = _get_setting("LDAP_USER_DN_TEMPLATE")
    if user_dn_template:
        return user_dn_template.format(username=username)

    domain = _get_setting("LDAP_DOMAIN")
    if domain:
        return f"{username}@{domain}"

    return username


def authenticate_ldap_user(username: str, password: str) -> bool:
    """Authenticate a user against LDAP with a simple bind."""
    if not username or not password:
        raise LDAPAuthenticationError("Username and password are required")

    server_uri = _get_setting("LDAP_SERVER_URI")
    if not server_uri:
        raise LDAPAuthenticationError("LDAP_SERVER_URI is not configured")

    try:
        from ldap3 import ALL, Tls, Server, Connection
        from ldap3.core.exceptions import LDAPException
    except ImportError as exc:
        raise LDAPAuthenticationError("ldap3 package is not installed") from exc

    use_ssl = _get_setting("LDAP_USE_SSL", "false").lower() == "true"
    validate_cert = _get_setting("LDAP_VALIDATE_CERT", "true").lower() == "true"
    tls = None
    if use_ssl:
        tls = Tls(validate=ssl.CERT_REQUIRED if validate_cert else ssl.CERT_NONE)

    user_dn = _build_user_dn(username)
    server = Server(server_uri, get_info=ALL, use_ssl=use_ssl, tls=tls)

    try:
        connection = Connection(
            server,
            user=user_dn,
            password=password,
            auto_bind=True,
            raise_exceptions=False,
        )
    except LDAPException as exc:
        raise LDAPAuthenticationError("LDAP bind failed") from exc

    if not connection.bound:
        return False

    connection.unbind()
    return True
