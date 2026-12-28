#!/usr/bin/env bash
set -euo pipefail

# PostgreSQL 首次初始化脚本：
# 在同一个 PostgreSQL 实例内创建 3 个隔离数据库与对应独立最小权限账号：
#   1. pp_baseball_prod    (生产业务库)
#   2. pp_baseball_staging (测试业务库)
#   3. umami               (Umami 埋点统计库)

psql -v ON_ERROR_STOP=1 --username "${POSTGRES_USER}" --dbname "${POSTGRES_DB:-postgres}" <<-EOSQL
  DO \$\$
  BEGIN
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = '${POSTGRES_PROD_USER:-pp_prod}') THEN
      CREATE ROLE "${POSTGRES_PROD_USER:-pp_prod}" LOGIN PASSWORD '${POSTGRES_PROD_PASSWORD}';
    END IF;
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = '${POSTGRES_STAGING_USER:-pp_staging}') THEN
      CREATE ROLE "${POSTGRES_STAGING_USER:-pp_staging}" LOGIN PASSWORD '${POSTGRES_STAGING_PASSWORD}';
    END IF;
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = '${UMAMI_DB_USER:-umami}') THEN
      CREATE ROLE "${UMAMI_DB_USER:-umami}" LOGIN PASSWORD '${UMAMI_DB_PASSWORD}';
    END IF;
  END
  \$\$;

  SELECT 'CREATE DATABASE pp_baseball_prod OWNER "${POSTGRES_PROD_USER:-pp_prod}"'
  WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'pp_baseball_prod')\gexec

  SELECT 'CREATE DATABASE pp_baseball_staging OWNER "${POSTGRES_STAGING_USER:-pp_staging}"'
  WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'pp_baseball_staging')\gexec

  SELECT 'CREATE DATABASE umami OWNER "${UMAMI_DB_USER:-umami}"'
  WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'umami')\gexec

  REVOKE ALL ON DATABASE pp_baseball_prod FROM PUBLIC;
  REVOKE ALL ON DATABASE pp_baseball_staging FROM PUBLIC;
  REVOKE ALL ON DATABASE umami FROM PUBLIC;

  GRANT ALL PRIVILEGES ON DATABASE pp_baseball_prod TO "${POSTGRES_PROD_USER:-pp_prod}";
  GRANT ALL PRIVILEGES ON DATABASE pp_baseball_staging TO "${POSTGRES_STAGING_USER:-pp_staging}";
  GRANT ALL PRIVILEGES ON DATABASE umami TO "${UMAMI_DB_USER:-umami}";
EOSQL

echo "[init-dbs] Initialized pp_baseball_prod, pp_baseball_staging, and umami databases."
