.mode column
.headers on
SELECT tracking_number, last_status, pickup_code
FROM parcels
WHERE pickup_code IS NOT NULL AND trim(pickup_code) != '';

UPDATE parcels
SET pickup_code = NULL,
    updated_at = CAST(strftime('%s','now') AS integer) * 1000
WHERE pickup_code IS NOT NULL
  AND trim(pickup_code) != ''
  AND upper(replace(coalesce(last_status,''),' ','_')) NOT LIKE '%AT_PICKUP%'
  AND upper(replace(coalesce(last_status,''),' ','_')) NOT LIKE '%READY_FOR_PICKUP%'
  AND upper(replace(coalesce(last_status,''),' ','_')) NOT LIKE '%AWAITING_PICKUP%'
  AND NOT (
    upper(replace(coalesce(last_status,''),' ','_')) LIKE '%PICKUP%'
    AND upper(replace(coalesce(last_status,''),' ','_')) NOT LIKE '%PICKED_UP%'
  );

SELECT changes() AS cleared_rows;

SELECT tracking_number, last_status, pickup_code
FROM parcels
WHERE pickup_code IS NOT NULL AND trim(pickup_code) != '';
