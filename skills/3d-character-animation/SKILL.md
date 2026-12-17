---
name: 3d-character-animation
description: Personagens GLB no LIFEVERSE: DESTINY. Use ao trabalhar nesse tema.
---
# Personagens GLB
## Instruções
- Clonar com SkeletonUtils.
- Transições com fade de ~0,18 s.
- Manter só os clipes usados (build-assets.mjs).
## Procedimento
Adicionar clipe à lista CLIPS, reprocessar, mapear no estado.
## Exemplo
`getAnim={() => moving ? 'Walking_A' : 'Idle'}`
## Padrão de qualidade
Sem pose T, sem deslizar os pés visivelmente.
