# Roteiro por fase
| Fase | Tema | Situação |
|---|---|---|
| 1 | Arquitetura, estrutura, documentação | feita (repositório GitHub pendente de criação) |
| 2 | Cidade, personagem, câmera, movimento | feita |
| 3 | Física, colisões, animações, toque | feita; falta teste em Android real e medição de FPS |
| 4 | Login, termos, privacidade, cookies, nascimento único | código e banco prontos; falta publicar e testar com e-mail real |
| 5 | Família, classes, poderes | classes, níveis, treino e irmãos feitos; casamento, filhos, herança e poderes raros pendentes |
| 6 | Economia e profissões | pendente |
| 7 | Multiplayer | pendente |
| 8 | NPCs e Consciência (IA) | pendente; IA tem custo por uso |
| 9 | Morte permanente e legado | pendente |
| 10 | Painel administrativo | pendente |
| 11 | Segurança, otimização, testes | pendente |
| 12 | Publicação | pendente |

Otimização já feita: instanciamento, texturas 256 px, modelos quantizados, sombra única, modo leve.
Ainda falta: LOD, carregamento por regiões, compressão meshopt/KTX2, divisão do pacote JavaScript.

## Atualização: combate (Etapa B, parte 1)
Feito: 6 kits de classe, ataque, habilidade, esquiva, 3 inimigos com IA e telégrafo, partículas, anéis, números de dano, tremor de câmera.
Atualização: com conta, XP, Essência e missões de caça são salvos pelo servidor (report_kill, com limite de ritmo).
Limites: o combate roda no cliente (o servidor validará na Fase 7); XP de combate não é salvo; a derrota na demo só reinicia (morte permanente fica para a Fase 9); inimigos ignoram árvores.
