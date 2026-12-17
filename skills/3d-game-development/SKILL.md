---
name: 3d-game-development
description: Estrutura de um jogo 3D web no LIFEVERSE: DESTINY. Use ao trabalhar nesse tema.
---
# Estrutura de um jogo 3D web
## Instruções
- Regras puras em game-engine; renderização só no frontend.
- Estado por quadro em objetos mutáveis, nunca em estado React.
- Cada função visível deve funcionar; nada de botão decorativo.
## Procedimento
Nova mecânica: regra pura, teste, componente, teste no celular.
## Exemplo
`stepNpc(state, def, player, dt)` recebe e devolve dados, sem Three.js.
## Padrão de qualidade
Testes passam e a mecânica foi exercitada no navegador.
