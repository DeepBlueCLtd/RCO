/** Mock mode stores the string 'null' until then. */
export const isDestroyed = (item: Pick<Item, 'destructionDate'>): boolean =>
  Boolean(item.destructionDate) && item.destructionDate !== 'null'
