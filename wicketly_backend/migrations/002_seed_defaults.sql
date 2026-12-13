-- Default reference configuration and series catalog for Wicketly

INSERT INTO scoring_rules (id, config_json, updated_at)
VALUES (
  1,
  '{"winner":{"exactPoints":50},"team_score":{"maxPoints":50,"exactBonus":10,"maxDiff":50,"minPartialPoints":5},"player_runs":{"maxPoints":40,"exactBonus":10,"maxDiff":40,"minPartialPoints":4},"top_bowler":{"top1Points":50,"top2Points":35,"top3Points":20,"perWicketFallback":10}}'::jsonb,
  NOW()
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO monthly_competitions (month_key, status)
VALUES (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM'), 'active')
ON CONFLICT (month_key) DO NOTHING;

INSERT INTO upcoming_series (id, series_name, country, region, start_date, venue_city)
VALUES
  ('series-ind-aus-2027', 'Border-Gavaskar ODI & T20I Trophy', 'India', 'South Asia', '2027-01-18', 'Mumbai, India'),
  ('series-aus-sa-2027', 'Australia vs South Africa Summer Series', 'Australia', 'Oceania', '2027-01-24', 'Melbourne, Australia'),
  ('series-eng-ind-2027', 'England Home White-Ball Championship', 'England', 'Europe', '2027-02-05', 'London, England'),
  ('series-pak-nz-2027', 'Pakistan Super Tri-Series', 'Pakistan', 'South Asia', '2027-01-29', 'Lahore, Pakistan'),
  ('series-sa-eng-2027', 'SA20 & International Showcase', 'South Africa', 'Africa', '2027-01-22', 'Cape Town, South Africa'),
  ('series-nz-wi-2027', 'New Zealand Summer T20I Series', 'New Zealand', 'Oceania', '2027-02-10', 'Auckland, New Zealand'),
  ('series-sl-pak-2027', 'Lanka Premier International Cup', 'Sri Lanka', 'South Asia', '2027-02-14', 'Colombo, Sri Lanka'),
  ('series-ban-wi-2027', 'Bangladesh Home T20I Series', 'Bangladesh', 'South Asia', '2027-02-12', 'Dhaka, Bangladesh'),
  ('series-usa-wi-2027', 'North America Cricket Classic', 'USA', 'Americas', '2027-02-20', 'Dallas, USA'),
  ('series-uae-ilt20-2027', 'Desert Champions Cup', 'UAE', 'Middle East', '2027-01-15', 'Dubai, UAE')
ON CONFLICT (id) DO UPDATE SET
  series_name = EXCLUDED.series_name,
  country = EXCLUDED.country,
  region = EXCLUDED.region,
  start_date = EXCLUDED.start_date,
  venue_city = EXCLUDED.venue_city;
