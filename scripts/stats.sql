SELECT
  country_code,
  sum(visits) AS visits,
  sum(outbound_clicks) AS clicks,
  -- The goal of docs/PRD.md is 15.
  round(100.0 * sum(outbound_clicks) / sum(visits)) AS percent
FROM daily_counts
WHERE day > date('now', '-30 days')
GROUP BY country_code
ORDER BY visits DESC, country_code
