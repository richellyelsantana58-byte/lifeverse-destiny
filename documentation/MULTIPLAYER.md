# Multiplayer (fase de testes com amigos)

- **Como funciona:** Supabase Realtime (Broadcast + Presence), sem servidor extra e sem custo adicional. Cada sala é um canal `lv:<código>`. Todos que usam o mesmo código de sala (menu → Multiplayer) se veem.
- **Enviado 8×/s:** nome, posição, direção, animação, classe, nível, vida, aparência. Também há chat e golpes em prédios (para o desabamento aparecer para todos).
- **Validação:** tudo que chega é validado e limitado em `game-engine/src/net.ts` (números finitos, limites do mundo, animações conhecidas, texto sem HTML, 160 caracteres, 1,2 s entre mensagens, máximo 24 jogadores).
- **Sem conta/servidor (demo):** abas do mesmo navegador se enxergam (BroadcastChannel).
- **PvP:** desligado. Jogadores não causam dano uns aos outros.
- **Limitações (honestas):** é cliente-confiável (sem servidor autoritativo): um cliente adulterado poderia mentir posição/vida. Monstros e Conselho são locais a cada jogador (cada um vê os seus). Notoriedade é local. Antes de jogo público: servidor autoritativo (Colyseus/Node em Railway, pago), PvP em arena, moderação do chat.
