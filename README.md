# Projeto 2027 — Minha melhor versão

Painel pessoal de metas, rotina, hábitos, finanças, estudos, carreira, diário e leituras.
React, TypeScript, Tailwind CSS e Supabase.

## Usar agora, sem configurar nada

```bash
npm install
npm run dev
```

Abra o endereço mostrado no terminal. Sem Supabase, o app funciona em **modo local**: os dados ficam gravados
só naquele navegador e não têm senha. Faça backups em Configurações.

## Ativar login e nuvem (Supabase)

1. Crie um projeto gratuito em https://supabase.com.
2. No **SQL Editor**, cole e execute o conteúdo de `supabase/migrations/0001_inicial.sql` uma única vez.
3. Copie `.env.example` para `.env.local` e preencha com a URL e a chave pública (anon ou publishable) do projeto.
   Nunca use a chave `service_role` ou `secret` aqui: ela ignora a proteção dos dados.
4. Em **Authentication > URL Configuration**, informe o endereço do app (por exemplo `http://localhost:5173`).
5. Reinicie `npm run dev`, crie sua conta e, se quiser, desative novos cadastros em **Authentication**.

Se você já usava o modo local, baixe um backup **antes** do passo 3 e restaure-o depois de entrar na conta.

Cada tabela tem Row Level Security: a conta só acessa os próprios registros. Os anexos ficam em um bucket privado.
O conteúdo não é criptografado de ponta a ponta, então quem administra o projeto Supabase consegue vê-lo.

## Publicar

`npm run build` gera a pasta `dist`. Vercel e Netlify já têm as regras de rota prontas (`vercel.json` e
`public/_redirects`). Cadastre lá as duas variáveis do `.env.local` e inclua o novo endereço no passo 4.

## Testes

```bash
npm test           # cálculos e banco (a migração roda em um Postgres embutido)
npm run test:e2e   # fluxos no Google Chrome instalado
```

Os testes de navegador usam sempre o modo local, nunca os seus dados.

## Como os números são calculados

- **Meu 2027 em números**: só entram registros com data em 2027.
- **Dinheiro economizado**: receitas menos despesas já realizadas. Compras no cartão contam no mês da fatura.
- **Sequência de hábitos**: um dia em branco pausa a contagem; dois dias previstos seguidos em branco a reiniciam.
- **Datas**: seguem o fuso America/Cuiaba, mesmo que o aparelho esteja em outro.

## Onde está cada coisa

- `src/lib/logic.ts`: regras de cálculo
- `src/lib/schema.ts`: tabelas e tipos, iguais aos do SQL
- `src/lib/backend.ts`: gravação no Supabase ou no navegador
- `src/pages`: uma tela por arquivo
