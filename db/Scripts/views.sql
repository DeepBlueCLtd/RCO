-- loanUsers source

CREATE VIEW loanUsers AS
SELECT
  i.loanedTo as id,
  COUNT(i.id) as numItems,
  u.username
from 
  item i
INNER JOIN "_users" u ON
  i.loanedTo = u.id
GROUP BY
  u.name,
  i.loanedTo;


-- richItem source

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
