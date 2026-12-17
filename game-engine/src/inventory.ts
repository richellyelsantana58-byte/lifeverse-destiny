export type Inventory = Record<string, number>;
export const addItem = (inv: Inventory, id: string, n = 1): Inventory => ({ ...inv, [id]: (inv[id] ?? 0) + n });
