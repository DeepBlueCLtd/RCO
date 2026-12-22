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

-- see migrations/2026-12-22-rich-item-names.sql, which defines it
