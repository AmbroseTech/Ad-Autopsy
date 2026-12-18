"""Strict SSRF defense layer for user-submitted URLs (e.g. landing pages)."""

from __future__ import annotations

import ipaddress
import socket
from urllib.parse import urlparse

BLOCKED_HOSTNAMES = {
    "localhost",
    "localhost.localdomain",
    "metadata.google.internal",
    "metadata",
    "169.254.169.254",
    "postgres",
    "redis",
    "backend",
    "worker",
    "ollama",
    "nginx",
    "host.docker.internal",
}

ALLOWED_SCHEMES = {"http", "https"}


class SSRFError(ValueError):
    """Raised when a URL fails SSRF validation."""


def _is_forbidden_ip(ip_str: str) -> bool:
    try:
        ip = ipaddress.ip_address(ip_str)
    except ValueError:
        return True
    return (
        ip.is_private
        or ip.is_loopback
        or ip.is_link_local
        or ip.is_multicast
        or ip.is_reserved
        or ip.is_unspecified
    )


def validate_external_url(url: str, resolve_dns: bool = True) -> str:
    """Validate that a URL is strictly public HTTP/HTTPS and not targeting internal infra."""
    if not url or not isinstance(url, str):
        raise SSRFError("URL must be a non-empty string.")

    trimmed = url.strip()
    if len(trimmed) > 2048:
        raise SSRFError("URL exceeds maximum length of 2048 characters.")

    parsed = urlparse(trimmed)
    if parsed.scheme.lower() not in ALLOWED_SCHEMES:
        raise SSRFError(f"Disallowed URL scheme: {parsed.scheme!r}. Only http and https are permitted.")

    if not parsed.hostname:
        raise SSRFError("URL must include a valid hostname.")

    hostname = parsed.hostname.lower().rstrip(".")
    if hostname in BLOCKED_HOSTNAMES or hostname.endswith(".local") or hostname.endswith(".internal"):
        raise SSRFError(f"Blocked internal hostname: {hostname!r}.")

    # Reject raw IP literals that are private/loopback/link-local/metadata
    is_ip_literal = False
    try:
        ipaddress.ip_address(hostname)
        is_ip_literal = True
    except ValueError:
        is_ip_literal = False

    if is_ip_literal:
        if _is_forbidden_ip(hostname):
            raise SSRFError(f"Blocked non-public IP address: {hostname!r}.")
        return trimmed

    if resolve_dns:
        try:
            infos = socket.getaddrinfo(hostname, parsed.port or (443 if parsed.scheme == "https" else 80))
        except socket.gaierror as exc:
            raise SSRFError(f"Could not resolve hostname {hostname!r}: {exc}") from exc

        if not infos:
            raise SSRFError(f"No DNS records found for hostname {hostname!r}.")

        for info in infos:
            sockaddr = info[4]
            ip_addr = sockaddr[0]
            if _is_forbidden_ip(ip_addr):
                raise SSRFError(f"Hostname {hostname!r} resolved to forbidden IP {ip_addr!r}.")

    return trimmed
