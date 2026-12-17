---
name: game-physics
description: Rapier no LIFEVERSE: DESTINY. Use ao trabalhar nesse tema.
---
# Rapier
## Instruções
- Personagens cinemáticos com character controller.
- Colisores simples (cubóide, cilindro, cápsula).
- Queda fora do mundo reposiciona, nunca pune.
## Procedimento
Adicionar dado em world.ts, criar colisor, andar contra ele.
## Exemplo
`c.computeColliderMovement(col, delta)`
## Padrão de qualidade
Não atravessa paredes; sobe degraus de até 0,4 m.
