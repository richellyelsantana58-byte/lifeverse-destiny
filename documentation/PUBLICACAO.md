# Do celular
## GitHub
1. No Chrome, abra github.com/new, nome `lifeverse-destiny`, marque **Private** e "Add a README", crie.
2. Peça ao Claude para enviar o código para esse repositório.

## Vercel (frontend)
vercel.com → Add New → Project → importe o repositório. O `vercel.json` já define o build. Deploy.
Só considere publicado depois de abrir o endereço gerado.

## Supabase (depois de ter o endereço da Vercel)
1. supabase.com → projeto lifeverse-destiny → Authentication → URL Configuration:
   em **Site URL** e **Redirect URLs** coloque o endereço da Vercel.
2. O e-mail padrão do Supabase só envia para membros da sua organização e tem limite baixo.
   Para outras pessoas, configure SMTP próprio em Authentication → SMTP (ex.: Resend ou Brevo).
3. Antes de abrir ao público: contato na política de privacidade, revisão jurídica e CAPTCHA.

## Fases futuras
Railway (servidor Colyseus). Variáveis: ver `.env.example`.

## Custos e limites (confira os preços atuais nos sites)
- Vercel Hobby: gratuito, uso não comercial.
- Railway: crédito de teste; depois é pago.
- Supabase Free: poucos projetos ativos e pausa por inatividade.

## Cloudflare Pages (frontend)
Conectar o repositório. Framework: nenhum. Build command: `npm ci && npm run build`. Output directory: `frontend/dist`.
Node 22 (variável NODE_VERSION=22). Variáveis opcionais: VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY.
Depois, em Supabase → Authentication → URL Configuration, coloque o endereço `*.pages.dev`.
Sem Git: `npm run build` e envie a pasta `frontend/dist` por Upload direto.
