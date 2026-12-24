-- The date of the latest NYC health inspection matched to a place, or NULL. NYC lists only
-- restaurants with an active permit, so a match is evidence the place is still open. Set by
-- match-inspections (workers/internal/inspections); NULL says nothing either way.
ALTER TABLE places ADD COLUMN inspected_on date;
