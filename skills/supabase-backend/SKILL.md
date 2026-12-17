---
name: supabase-backend
description: Supabase no LIFEVERSE: DESTINY. Use ao trabalhar nesse tema.
---
# Supabase
## Instruções
- RLS em toda tabela pública.
- Chave secreta só no servidor.
- Alterações por migration; dinheiro por transação.
## Procedimento
Projeto de teste, migration, advisors, teste de acesso negado.
## Exemplo
`using (user_id = (select auth.uid()))`
## Padrão de qualidade
Usuário A não lê dados do usuário B.
