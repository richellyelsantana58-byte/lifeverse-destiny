/** Valores espelhados nas funções SQL (o servidor é quem vale). Moedas são fictícias, sem valor real. */
export type Slot = 'weapon' | 'armor';
export const ITEMS = {
  'Arma de ferro': { slot: 'weapon' as Slot, price: 200, atk: 1.25, def: 0 },
  'Arma de aço': { slot: 'weapon' as Slot, price: 1500, atk: 1.6, def: 0 },
  'Arma rúnica': { slot: 'weapon' as Slot, price: 12000, atk: 2.2, def: 0 },
  'Couro reforçado': { slot: 'armor' as Slot, price: 150, atk: 1, def: 0.1 },
  'Cota de malha': { slot: 'armor' as Slot, price: 1200, atk: 1, def: 0.2 },
  'Armadura rúnica': { slot: 'armor' as Slot, price: 10000, atk: 1, def: 0.3 },
} as const;
export type ItemId = keyof typeof ITEMS;
export const ESSENCE_PRICE = 8;
export const TAX_RATE = 0.1;
export const SALARY_COOLDOWN_S = 300;
export const JOBS = {
  entregador: { name: 'Entregador', salary: 40, minLevel: 1 },
  guarda: { name: 'Guarda da vila', salary: 90, minLevel: 3 },
  ferreiro: { name: 'Ferreiro', salary: 160, minLevel: 6 },
} as const;
export type JobId = keyof typeof JOBS;
export const salaryTax = (gross: number) => Math.floor(gross * TAX_RATE);
export const netSalary = (gross: number) => gross - salaryTax(gross);
export type Equipment = Partial<Record<Slot, ItemId>>;
export function gearStats(eq: Equipment | null | undefined) {
  const w = eq?.weapon ? ITEMS[eq.weapon] : null, a = eq?.armor ? ITEMS[eq.armor] : null;
  return { atk: w?.atk ?? 1, def: a?.def ?? 0 };
}
export const canAfford = (balance: number, price: number) => balance >= price;
