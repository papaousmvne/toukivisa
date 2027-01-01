-- Errors reported by visitors. Nothing here says who sent them.
CREATE TABLE reports (
  id            INTEGER PRIMARY KEY,
  country_code  TEXT NOT NULL,
  message       TEXT NOT NULL,
  -- UTC date, YYYY-MM-DD. The message is deleted 90 days later.
  received_on   TEXT NOT NULL
);

CREATE INDEX reports_by_day ON reports (received_on);
