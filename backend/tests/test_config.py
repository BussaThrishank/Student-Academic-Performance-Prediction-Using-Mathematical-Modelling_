from app.config import _build_engine_options, _normalize_database_url


def test_supabase_database_url_normalization():
    raw = "postgresql://postgres.abc:secret@aws-0-ap-south-1.pooler.supabase.com:6543/postgres"
    normalized = _normalize_database_url(raw)
    assert normalized.startswith("postgresql+psycopg://")
    assert "sslmode=require" in normalized

    opts = _build_engine_options(normalized)
    assert opts["pool_pre_ping"] is True
    assert opts["connect_args"]["prepare_threshold"] is None
