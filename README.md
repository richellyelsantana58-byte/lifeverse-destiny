# LIFEVERSE: DESTINY
Uma vida. Um destino. Um universo inteiro.

## Estado atual (v0.1.0)
Demonstração 3D local, de um jogador. **Sem** login, banco de dados, multiplayer ou IA.

Funciona: cidade 3D, personagem GLB animado, câmera em terceira pessoa com desvio de paredes, física Rapier
(gravidade, colisões, degraus, caixas empurráveis), 3 moradores com rotas e falas fixas, dia/noite, chuva,
neblina, sons sintetizados, joystick e botões de toque, teclado/mouse, mapa, inventário (moedas, só na memória).

## Rodar
    npm ci
    npm run dev        # http://localhost:5173
    npm test
    npm run build      # saída em frontend/dist
    npm run build:single -w frontend   # um único index.html

## Estrutura
- `frontend/` React + React Three Fiber
- `game-engine/` regras puras e dados do mundo (testáveis; reutilizáveis no servidor)
- `backend/` servidor Colyseus (planejado, Fase 7)
- `database/` esquema proposto (não aplicado)
- `assets/` licenças e script de compressão dos modelos
- `documentation/` arquitetura, roteiro, publicação, conectores
- `skills/` guias técnicos do projeto

## Créditos
Modelos KayKit (Adventurers e City Builder Bits), de Kay Lousberg, CC0. Ver `assets/licenses/`.
