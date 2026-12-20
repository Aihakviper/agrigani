from unittest.mock import patch

from django.test import SimpleTestCase

from config.database import build_database_config
from config.settings import BASE_DIR


class DatabaseConfigTests(SimpleTestCase):
    def test_defaults_to_sqlite_when_no_postgres_env_is_set(self):
        with patch.dict('os.environ', {}, clear=True):
            cfg = build_database_config(BASE_DIR)
        self.assertEqual(cfg['ENGINE'], 'django.db.backends.sqlite3')
        self.assertEqual(cfg['NAME'], BASE_DIR / 'db.sqlite3')

    def test_parses_supabase_database_url_with_ssl(self):
        url = (
            'postgresql://postgres.myref:p%40ss%23word@'
            'aws-0-eu-central-1.pooler.supabase.com:5432/postgres'
        )
        with patch.dict('os.environ', {'DATABASE_URL': url}, clear=True):
            cfg = build_database_config(BASE_DIR)
        self.assertEqual(cfg['ENGINE'], 'django.db.backends.postgresql')
        self.assertEqual(cfg['NAME'], 'postgres')
        self.assertEqual(cfg['USER'], 'postgres.myref')
        self.assertEqual(cfg['PASSWORD'], 'p@ss#word')
        self.assertEqual(cfg['HOST'], 'aws-0-eu-central-1.pooler.supabase.com')
        self.assertEqual(cfg['PORT'], '5432')
        self.assertEqual(cfg['CONN_MAX_AGE'], 60)
        self.assertEqual(cfg['OPTIONS'], {'sslmode': 'require'})

    def test_respects_explicit_sslmode_query_parameter(self):
        url = 'postgres://user:pass@localhost:5432/agrigani?sslmode=disable'
        with patch.dict('os.environ', {'DATABASE_URL': url}, clear=True):
            cfg = build_database_config(BASE_DIR)
        self.assertEqual(cfg['OPTIONS'], {'sslmode': 'disable'})

    def test_supports_individual_db_host_env_vars(self):
        env = {
            'DB_HOST': 'db.example.supabase.co',
            'DB_NAME': 'postgres',
            'DB_USER': 'postgres',
            'DB_PASSWORD': 'secret',
            'DB_PORT': '5432',
        }
        with patch.dict('os.environ', env, clear=True):
            cfg = build_database_config(BASE_DIR)
        self.assertEqual(cfg['ENGINE'], 'django.db.backends.postgresql')
        self.assertEqual(cfg['HOST'], 'db.example.supabase.co')
        self.assertEqual(cfg['OPTIONS'], {'sslmode': 'require'})

    def test_rejects_unsupported_database_url_scheme(self):
        with patch.dict('os.environ', {'DATABASE_URL': 'mysql://user:pass@host/db'}, clear=True):
            with self.assertRaises(ValueError):
                build_database_config(BASE_DIR)
