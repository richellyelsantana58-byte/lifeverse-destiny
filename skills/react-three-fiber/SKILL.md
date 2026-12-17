---
name: react-three-fiber
description: React Three Fiber no LIFEVERSE: DESTINY. Use ao trabalhar nesse tema.
---
# React Three Fiber
## Instruções
- Sem setState dentro de useFrame, exceto quando o valor muda.
- Carregue GLB com o hook `useModel` e Suspense.
- Física em useBeforePhysicsStep.
## Procedimento
Criar componente, ligar ao Scene, testar montagem e desmontagem.
## Exemplo
`useFrame((_, dt) => mixer.update(Math.min(dt, 0.05)))`
## Padrão de qualidade
Sem alocações evitáveis por quadro.
