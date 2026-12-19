# Realismo, física e gráficos (pedido do proprietário em 17/12/2026)
**Executar somente quando chegar a etapa de realismo e física.** O jogo é em paisagem (já aplicado).

1. Gráficos: PBR, texturas em alta, normal/displacement/AO, reflexos, GI quando viável, sombras de alta resolução,
   volumétricos, IBL, HDR/tone mapping, bloom, motion blur, profundidade de campo, anti-aliasing, céu e nuvens,
   dia/noite, chuva, neblina, tempestades.
2. Shaders: água, pele, cabelo, tecidos e armaduras, metal, madeira, pedra, concreto, vidro, superfícies molhadas
   e poças, vegetação ao vento, fogo, fumaça, explosões, partículas.
3. Física: massa, inércia, atrito, dano por queda, carregar objetos, destruição, ragdoll, impactos, cordas,
   portas e articulações, veículos com suspensão, água; sem atravessamentos.
4. Personagens: transições suaves, IK de mãos e pés, adaptação ao terreno, combate, expressões, roupas e cabelo
   simulados, reações.
5. Mundo: vegetação detalhada, interiores, iluminação de rua, rotinas de NPC, animais, trânsito, clima,
   som posicional, pegadas, distância de visão ajustável, LOD.
6. Perfis: ULTRA, ALTO, MÉDIO, BAIXO, PERSONALIZADO; resolução dinâmica, culling, carregamento por regiões,
   ajuste automático. Nunca forçar ULTRA em aparelho incapaz.
7. Multiplayer: validação no servidor, sincronia, interpolação e previsão, proteção contra trapaça.
8. Regra: medir desempenho e fazer demonstração real antes; nada simulado; testar em Android e PC.

## Estado atual (implementado em 19/12/2026)
- Perfis de qualidade BAIXO, MÉDIO, ALTO e ULTRA (`game-engine/src/quality.ts`), com seletor no menu. O PERSONALIZADO ainda não existe.
- Pós-processamento: bloom, tom de cor ACES, vinheta, SMAA e oclusão ambiente (N8AO, só ULTRA).
- Texturas procedurais com mapa de relevo (grama, areia, neve, rocha, pedra, madeira), geradas no navegador.
- Shader de detalhe de superfície (`game/detail.ts`): tijolo e sujeira nas construções, grão no asfalto, trama de tecido, poros e brilho suave na pele, fios no cabelo e riscos no metal, com relevo por gradiente; desligado em BAIXO.
- Shaders: vento nas copas de árvores e grama instanciada, mar com ondas, fresnel, brilho do sol e espuma, céu com sol e lua.
- Física: caixotes e barris dinâmicos empurráveis (Rapier) e pedaços que voam quando um inimigo morre.
- Falta: ragdoll, veículos, IK de pés, cabelo e roupa simulados, terreno com relevo, modelos e texturas realistas (precisam de arte externa), medição em celular Android real.
