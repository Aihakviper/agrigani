#!/usr/bin/env bash
set -o errexit

pip install --no-cache-dir -r requirements.txt
python manage.py collectstatic --noinput
python manage.py migrate --noinput
if [ "${SEED_ON_BUILD:-False}" = "True" ]; then
  python manage.py seed_data
fi
