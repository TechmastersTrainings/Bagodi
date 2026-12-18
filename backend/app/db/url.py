from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse


def prepare_asyncpg_connection(raw_url: str) -> tuple[str, dict]:
    """Normalize a standard Postgres or Neon URL into an asyncpg SQLAlchemy URL and connect_args."""
    if not raw_url:
        return raw_url, {}

    cleaned = raw_url.strip().strip("'\"")
    parsed = urlparse(cleaned)
    scheme = parsed.scheme.lower()
    if scheme in ("postgres", "postgresql", "postgresql+psycopg", "postgresql+psycopg2"):
        scheme = "postgresql+asyncpg"

    connect_args: dict = {}
    hostname = (parsed.hostname or "").lower()
    if "-pooler" in hostname:
        # Disable asyncpg statement cache when connecting through Neon PgBouncer pooler
        connect_args["statement_cache_size"] = 0

    kept_params: list[tuple[str, str]] = []
    for key, value in parse_qsl(parsed.query, keep_blank_values=True):
        lower_key = key.lower()
        if lower_key == "sslmode":
            if value.lower() != "disable":
                connect_args["ssl"] = "require"
        elif lower_key == "channel_binding":
            # asyncpg handles TLS natively and rejects channel_binding as a keyword argument
            continue
        else:
            kept_params.append((key, value))

    if "ssl" not in connect_args and hostname.endswith(".neon.tech"):
        connect_args["ssl"] = "require"

    normalized_url = urlunparse(parsed._replace(scheme=scheme, query=urlencode(kept_params)))
    return normalized_url, connect_args
