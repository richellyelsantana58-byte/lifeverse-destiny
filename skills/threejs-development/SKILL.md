---
name: threejs-development
description: Three.js no LIFEVERSE: DESTINY. Use ao trabalhar nesse tema.
---
# Three.js
## Instruções
- Repetições usam InstancedMesh.
- Reutilize geometrias e materiais; libere o que criar manualmente.
- Uma luz com sombra.
## Procedimento
Medir `renderer.info` antes e depois de adicionar conteúdo.
## Exemplo
`m.setMatrixAt(i, matrix); m.computeBoundingSphere()`
## Padrão de qualidade
Sem aumento de draw calls sem motivo.
