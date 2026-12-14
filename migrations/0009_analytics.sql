-- Migration: cookieless visitor statistics for the admin dashboard (see src/lib/analytics.ts)
-- Run with: wrangler d1 execute sweetheart-db --remote --file=migrations/0009_analytics.sql
-- (The app also creates these tables on first use; this file documents the schema.)

-- Today's visitors: a daily-changing hash (never the IP itself). Deleted every night after the rollup.
CREATE TABLE IF NOT EXISTS analytics_visitors (
  day    TEXT NOT NULL,                     -- YYYY-MM-DD (Belgian time)
  hash   TEXT NOT NULL,                     -- SHA-256(secret + day + IP + browser), shortened
  mobile INTEGER NOT NULL DEFAULT 0,
  source TEXT NOT NULL DEFAULT 'Direct',    -- Google, Instagram, Direct, …
  PRIMARY KEY (day, hash)
);

-- Anonymous totals (kept 25 months)
CREATE TABLE IF NOT EXISTS analytics_days (day TEXT PRIMARY KEY, visitors INTEGER NOT NULL DEFAULT 0, mobile INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS analytics_sources (day TEXT NOT NULL, source TEXT NOT NULL, visitors INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, source));
CREATE TABLE IF NOT EXISTS analytics_pages (day TEXT NOT NULL, path TEXT NOT NULL, views INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, path));
