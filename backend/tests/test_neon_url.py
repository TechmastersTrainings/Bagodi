from app.db.url import prepare_asyncpg_connection


def test_prepare_asyncpg_connection_pooled_neon_url():
    raw = "postgresql://user:pass@ep-cool-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"
    url, connect_args = prepare_asyncpg_connection(raw)
    assert url.startswith("postgresql+asyncpg://user:pass@ep-cool-pooler.ap-southeast-1.aws.neon.tech/neondb")
    assert "sslmode" not in url
    assert "channel_binding" not in url
    assert connect_args == {"statement_cache_size": 0, "ssl": "require"}


def test_prepare_asyncpg_connection_direct_neon_url():
    raw = "postgresql://user:pass@ep-cool.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"
    url, connect_args = prepare_asyncpg_connection(raw)
    assert url.startswith("postgresql+asyncpg://user:pass@ep-cool.ap-southeast-1.aws.neon.tech/neondb")
    assert "statement_cache_size" not in connect_args
    assert connect_args == {"ssl": "require"}


def test_prepare_asyncpg_connection_psycopg_and_quoted_url():
    raw = '"postgresql+psycopg://user:pass@ep-cool-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require"'
    url, connect_args = prepare_asyncpg_connection(raw)
    assert url == "postgresql+asyncpg://user:pass@ep-cool-pooler.ap-southeast-1.aws.neon.tech/neondb"
    assert connect_args == {"statement_cache_size": 0, "ssl": "require"}
