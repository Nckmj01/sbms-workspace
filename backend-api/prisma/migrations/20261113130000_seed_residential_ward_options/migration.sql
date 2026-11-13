INSERT INTO "Location" (
    "county",
    "sub_county",
    "ward",
    "community",
    "risk_level",
    "coordinates",
    "elevation_dem",
    "distance_to_river_m",
    "is_flood_zone",
    "rainfall_avg_mm",
    "updatedAt"
)
SELECT
    seed."county",
    seed."sub_county",
    seed."ward",
    seed."community",
    seed."risk_level",
    seed."coordinates",
    seed."elevation_dem",
    seed."distance_to_river_m",
    seed."is_flood_zone",
    seed."rainfall_avg_mm",
    CURRENT_TIMESTAMP
FROM (VALUES
    ('Nairobi', 'Embakasi South', 'Kwa Njenga', 'Mukuru kwa Njenga', 'High', '-1.3142,36.8778', 1612.0, 35.0, true, 125.4),
    ('Nairobi', 'Mathare', 'Mabatini', 'Mathare 4A', 'High', '-1.2612,36.8584', 1624.5, 42.0, true, 130.2),
    ('Nairobi', 'Kibra', 'Sarang''ombe', 'Gatwekera (Kibera)', 'High', '-1.3168,36.7825', 1662.0, 60.0, true, 122.8),
    ('Nairobi', 'Langata', 'South C', 'Bellevue / Akiba', 'High', '-1.3198,36.8340', 1654.0, 210.0, true, 118.5),
    ('Nairobi', 'Langata', 'Nairobi West', 'Madaraka Estate', 'Medium', '-1.3093,36.8127', 1675.0, 450.0, false, 98.6),
    ('Nairobi', 'Starehe', 'Nairobi Central', 'CBD / Railway Area', 'Low', '-1.2864,36.8228', 1682.0, 650.0, false, 85.0),
    ('Nairobi', 'Dagoretti North', 'Kilimani', 'Valley Road / Argwings', 'Low', '-1.2917,36.7972', 1720.0, 950.0, false, 82.5),
    ('Nairobi', 'Kasarani', 'Roysambu', 'Mirema / Zimmerman', 'Low', '-1.2185,36.8785', 1665.0, 1200.0, false, 79.4),
    ('Kiambu', 'Ruiru', 'Kahawa Wendani', 'KU Main Perimeter', 'Medium', '-1.1821,36.9272', 1548.0, 190.0, true, 104.2),
    ('Nairobi', 'Langata', 'Karen', 'Karen Plains', 'Low', '-1.3210,36.7115', 1792.0, 1850.0, false, 68.0)
) AS seed(
    "county",
    "sub_county",
    "ward",
    "community",
    "risk_level",
    "coordinates",
    "elevation_dem",
    "distance_to_river_m",
    "is_flood_zone",
    "rainfall_avg_mm"
)
WHERE NOT EXISTS (
    SELECT 1
    FROM "Location" existing
    WHERE existing."county" = seed."county"
      AND existing."sub_county" = seed."sub_county"
      AND existing."ward" = seed."ward"
);
