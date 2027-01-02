-- Totals only: nothing here says who visited, nor when in the day.
CREATE TABLE daily_counts (
  -- UTC date, YYYY-MM-DD.
  day              TEXT NOT NULL,
  country_code     TEXT NOT NULL,
  visits           INTEGER NOT NULL DEFAULT 0,
  -- Visits with at least one click to an official site.
  outbound_clicks  INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, country_code)
) WITHOUT ROWID;
