import os
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse


def _resolve_sslmode(host: str, explicit_sslmode: str | None = None) -> str | None:
    """Require SSL for non-local Postgres hosts unless explicitly overridden."""
    sslmode = explicit_sslmode or os.getenv('DB_SSLMODE')
    if sslmode:
        return sslmode
    if host not in ('localhost', '127.0.0.1', '::1'):
        return 'require'
    return None


def build_database_config(base_dir: Path) -> dict:
    """Build Django database configuration from DATABASE_URL, DB_HOST, or local SQLite."""
    conn_max_age = int(os.getenv('DB_CONN_MAX_AGE', '60'))
    database_url = os.getenv('DATABASE_URL', '').strip()

    if database_url:
        parsed = urlparse(database_url)
        if parsed.scheme not in ('postgres', 'postgresql'):
            raise ValueError(f'Unsupported DATABASE_URL scheme: {parsed.scheme}')
        host = parsed.hostname or 'localhost'
        query_sslmode = parse_qs(parsed.query).get('sslmode', [None])[0]
        sslmode = _resolve_sslmode(host, query_sslmode)
        config = {
            'ENGINE': 'django.db.backends.postgresql',
            'NAME': unquote(parsed.path.lstrip('/')) or 'postgres',
            'USER': unquote(parsed.username or ''),
            'PASSWORD': unquote(parsed.password or ''),
            'HOST': host,
            'PORT': str(parsed.port or 5432),
            'CONN_MAX_AGE': conn_max_age,
        }
        if sslmode:
            config['OPTIONS'] = {'sslmode': sslmode}
        return config

    db_host = os.getenv('DB_HOST', '').strip()
    if db_host:
        sslmode = _resolve_sslmode(db_host)
        config = {
            'ENGINE': 'django.db.backends.postgresql',
            'NAME': os.getenv('DB_NAME', 'postgres'),
            'USER': os.getenv('DB_USER', 'postgres'),
            'PASSWORD': os.getenv('DB_PASSWORD', ''),
            'HOST': db_host,
            'PORT': os.getenv('DB_PORT', '5432'),
            'CONN_MAX_AGE': conn_max_age,
        }
        if sslmode:
            config['OPTIONS'] = {'sslmode': sslmode}
        return config

    return {
        'ENGINE': 'django.db.backends.sqlite3',
        'NAME': base_dir / 'db.sqlite3',
    }
