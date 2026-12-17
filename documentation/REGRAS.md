# Regras do proprietário (17/12/2026)
Código: `game-engine/src/rules.ts` (testado). Ainda não há combate, morte nem economia no jogo.

## Roleta do nascimento
Nova roleta somente em: **1) morte** ou **2) pagamento muito caro**.
- Proteções: morte por falha técnica não conta; pagando, não pode estar em combate nem com dívidas; intervalo de 30 dias.
- Preço provisório: 1.000.000 moedas do jogo. Dinheiro real NÃO foi presumido (sorteio pago tem restrições legais).
- A decidir: o personagem antigo vai para o memorial; o dinheiro e os bens ficam com os herdeiros, não passam à nova vida
  (senão dá para acumular fortuna morrendo ou transferindo).
- Muda o pedido original de "um único nascimento": o banco hoje aplica um nascimento por conta; a segunda roleta
  será implementada junto com morte (Fase 9) e economia (Fase 6).

## PvP
- Fora de arena: modo matar desativado, ninguém causa dano a ninguém.
- Arena: os dois precisam aceitar o mesmo duelo. Padrão é treino (sem morte); mortal só se os dois confirmarem.
- Para o servidor (Fase 7): desconexão durante duelo nunca mata; NPC ou objeto não pode ser usado para matar fora da arena.
