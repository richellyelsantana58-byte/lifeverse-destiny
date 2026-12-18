import { describe, expect, it } from 'vitest';
import { gearStats, ITEMS, JOBS, netSalary, salaryTax } from '../src/economy';
import { takeDamage } from '../src/combat';
describe('economia', () => {
  it('imposto + líquido = bruto', () => Object.values(JOBS).forEach((j) => expect(salaryTax(j.salary) + netSalary(j.salary)).toBe(j.salary)));
  it('equipamento melhora ataque e defesa', () => {
    expect(gearStats({}).atk).toBe(1);
    expect(gearStats({ weapon: 'Arma rúnica', armor: 'Cota de malha' })).toEqual({ atk: 2.2, def: 0.2 });
  });
  it('armadura reduz dano com teto', () => { expect(takeDamage('mago', 100, 0.2)).toBe(80); expect(takeDamage('mago', 100, 5)).toBe(40); });
  it('itens mais caros são melhores', () => { expect(ITEMS['Arma de aço'].atk).toBeGreaterThan(ITEMS['Arma de ferro'].atk); expect(ITEMS['Armadura rúnica'].price).toBeGreaterThan(ITEMS['Cota de malha'].price); });
});
