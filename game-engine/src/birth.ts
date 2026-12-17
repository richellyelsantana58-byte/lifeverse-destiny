/** Mesmas probabilidades da função be_born no banco. O sorteio real é sempre do servidor. */
export const FAMILIES = [
  { kind: 'Família humilde', weight: 30, color: '#8d7b68', classes: ['miseravel', 'pobre', 'baixa'] },
  { kind: 'Família de classe média', weight: 28, color: '#3f8efc', classes: ['media', 'media_alta'] },
  { kind: 'Família de comerciantes', weight: 14, color: '#2ec4a6', classes: ['media', 'media_alta', 'rico'] },
  { kind: 'Família de guerreiros', weight: 12, color: '#e4572e', classes: ['baixa', 'media'] },
  { kind: 'Família desconhecida', weight: 9, color: '#4b4f6b', classes: ['miseravel', 'pobre'] },
  { kind: 'Família extremamente rica', weight: 5, color: '#f5b700', classes: ['rico', 'milionario', 'bilionario'] },
  { kind: 'Família nobre', weight: 2, color: '#c03bd6', classes: ['nobreza'] },
] as const;

export function familyIndex(roll: number) {
  let acc = 0;
  for (let i = 0; i < FAMILIES.length; i++) { acc += FAMILIES[i].weight; if (roll * 100 < acc) return i; }
  return FAMILIES.length - 1;
}
/** Ângulo (graus, horário a partir do topo) do meio de cada fatia. */
export function sliceMiddle(index: number) {
  const before = FAMILIES.slice(0, index).reduce((s, f) => s + f.weight, 0);
  return (before + FAMILIES[index].weight / 2) * 3.6;
}
