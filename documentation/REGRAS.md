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

## Morte permanente e renascimento (implementado no servidor, migração 007)
- Morte em combate chama `die()`: o personagem é encerrado e desvinculado da conta, e a conta ganha **um** direito de renascer.
- Proteção: nada de morte nos primeiros 30 s de vida. Falha de rede ou erro técnico só faz o personagem reaparecer; nunca mata de vez.
- Renascimento pago (`rebirth_by_payment`): 1.000.000 moedas fictícias, só após 30 dias de vida. Os valores ficam em `settings`.
- Sem morte ou pagamento não existe nova roleta (`NASCIMENTO_JA_USADO`). A interruptor `permadeath` em `settings` desliga a morte.
- Vidas anteriores ficam em `private.past_lives` (`my_past_lives()`).
- Pendente: PvP só em arena ou com modo matar desligado (precisa de multiplayer); legado/herança entre vidas.

## Artes de nível infinito (Percepção, Aura, Soberania)
Nomes originais. Desbloqueio no nível de personagem 3/5/12. Nível da arte = função de XP sem teto
(`xpForArtLevel`), treino server-side com `train_haki` (recarga 8 s). Patamares (tier) a cada
potência de 2 de nível, com "Absoluto +N" depois do último nome.
- Percepção: mostra previsão de vitória/derrota, ponto fraco (dano extra), intenção e stats conforme o patamar; câmera lenta de antevisão.
- Aura: dano e armadura crescem com o nível; gasta energia; chamas, raios e anel no chão.
- Soberania: pulso que paralisa inimigos de nível menor (cúpula visual); custo 40, recarga 14 s.

## O Conselho (lei da cidade) e construções destrutíveis
- Ataques (corpo a corpo, áreas e projéteis) danificam construções: rachaduras a 66% e 33%, desabamento ao zerar (2,4 s), colisor removido, reconstrução após 240 s se o jogador estiver longe.
- Dano a construções gera Notoriedade (proporcional ao tamanho). Níveis: Cidadão, Observado (10), Procurado (25), Perseguido (45), Inimigo da cidade (70), Fora da lei (90).
- Nível 2+: guardas do Conselho caçam o jogador; nível 4+: inquisidores. Matar guardas aumenta a notoriedade e eles voltam após 14 s se ainda forem pedidos.
- A notoriedade cai sozinha após 20 s sem crimes.
- **Limitação atual:** a notoriedade e a destruição são calculadas no cliente (sem validação do servidor); precisam virar regra do servidor antes do multiplayer.
