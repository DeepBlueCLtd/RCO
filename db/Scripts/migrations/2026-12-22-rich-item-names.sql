-- Add the names behind richItem's linked ids, so the Items list can sort by
-- the name shown instead of the stored id (issue 1213).
--
-- soul sorts by a linked record's name by following foreign keys. A view has
-- none, so richItem needs the names as columns of its own. The existing
-- columns are unchanged; the new ones follow them. Each name is a subquery,
-- not a join: items with no value (no platform, not on loan, ...) stay, and
-- queries that don't use a name, such as the row count, don't pay for it.
--
-- soul's free-text search looks in every column of the view, so the Items
-- search box also finds items by these names once this is applied.
--
-- Only the view is replaced; no data changes.
--
-- Apply once to each client database (db/RCO2.sqlite). Safe to re-run.

BEGIN;

DROP VIEW IF EXISTS richItem;

CREATE VIEW richItem AS
SELECT
  i.id, i.mediaType, i.legacyMediaType, i.startDate, i.endDate, i.batch,
  i.itemNumber, i.consecSheets, i.vaultLocation, i.remarks,
  i.protectiveMarking, i.protectionString, i.musterRemarks, i.loanedTo,
  i.loanedDate, i.dispatchJob, i.dispatchedDate, i.destruction,
  i.destructionDate, i.createdAt, i.createdBy,
  b.project, b.platform, b.vault, b.department,
  b.batchNumber AS batchNumber,
  (SELECT name FROM mediaType WHERE id = i.mediaType) AS mediaTypeName,
  (SELECT name FROM mediaType WHERE id = i.legacyMediaType) AS legacyMediaTypeName,
  (SELECT name FROM vaultLocation WHERE id = i.vaultLocation) AS vaultLocationName,
  (SELECT name FROM protectiveMarking WHERE id = i.protectiveMarking) AS protectiveMarkingName,
  (SELECT name FROM _users WHERE id = i.loanedTo) AS loanedToName,
  (SELECT name FROM _users WHERE id = i.createdBy) AS createdByName,
  (SELECT name FROM dispatch WHERE id = i.dispatchJob) AS dispatchJobName,
  (SELECT name FROM destruction WHERE id = i.destruction) AS destructionName,
  (SELECT name FROM project WHERE id = b.project) AS projectName,
  (SELECT name FROM platform WHERE id = b.platform) AS platformName,
  (SELECT name FROM vault WHERE id = b.vault) AS vaultName,
  (SELECT name FROM department WHERE id = b.department) AS departmentName
FROM item i
INNER JOIN batch b ON i.batch = b.id;

COMMIT;
