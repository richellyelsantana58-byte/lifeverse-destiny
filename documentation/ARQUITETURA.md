# Arquitetura

    Celular/PC ──HTTPS── Vercel (frontend estático)
        │ WebSocket                │ Auth (JWT) e leituras protegidas por RLS
    Railway: Colyseus + regras ──chave secreta── Supabase (PostgreSQL: fonte oficial)

## Princípios
1. O cliente envia intenções; o servidor decide e valida (movimento, dinheiro, nascimento, morte).
2. Dinheiro é um livro-razão somente de inserção, em transações SQL; saldo nunca é editado pelo cliente.
3. Um nascimento por conta, garantido por restrição UNIQUE no banco e sorteio no servidor.
4. Desconexão nunca mata: o personagem sai do mundo em segurança.
5. A IA só propõe ações; o servidor valida como faria com um jogador.
6. Administração: papel guardado no banco, verificado no backend, com MFA (TOTP do Supabase) e auditoria.

## Decisões e mudanças
| Decisão | Motivo |
|---|---|
| React 19.2 | @react-three/fiber 9 ainda não aceita 19.3+ |
| TypeScript 5.9, Vite 7 | versões maduras em vez dos lançamentos mais recentes |
| Drei adiado | a demo não precisou; entra quando houver uso |
| Modelos prontos CC0 em vez de Blender | personagens riggados e animados com licença livre; Blender fica para arte própria |
| game-engine separado | o servidor poderá validar com o mesmo mapa e as mesmas regras |

## Dependências e licenças
three, React, @react-three/fiber, zustand, Vite: MIT. @react-three/rapier: MIT. Rapier: Apache-2.0.
Colyseus (futuro): MIT. supabase-js (futuro): MIT. Confirmar ao adicionar cada pacote.

## Regras que precisam ser definidas antes das fases 4–9
- Idade mínima do jogador e proteção de menores (casamento/filhos só entre adultos verificáveis; chat moderado). Revisar LGPD.
- Exclusão de conta x árvore genealógica: anonimizar o registro e apagar dados pessoais.
- Velocidade do tempo de vida (quantos dias reais valem um ano).
