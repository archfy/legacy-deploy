# BrandLegacy Members

## Preview local end-to-end

Pre-requisitos:

- Docker Desktop ligado
- Node.js 20+

Fluxo unico:

```bash
npm run local:preview:up
```

Esse comando:

- gera `supabase/migrations/` local a partir das migrations legadas
- exclui `social listening` do fluxo local
- sobe o Supabase local via CLI
- reseta o banco com bootstrap compativel
- gera `.env.local` e `.env.docker`
- compila o app Next em modo `standalone` no host
- cria usuario admin/demo e workspace local
- sobe o app em `docker compose` usando imagem runtime

URLs locais:

- App: [http://localhost:3000](http://localhost:3000)
- Supabase Studio: [http://127.0.0.1:54323](http://127.0.0.1:54323)
- Inbucket: [http://127.0.0.1:54324](http://127.0.0.1:54324)

Credenciais demo padrao:

- Email: `admin@local.brandlegacy.test`
- Senha: `BrandLegacy123!`

Parar tudo:

```bash
npm run local:preview:down
```

## Arquivos principais

- `.env.example`
- `Dockerfile`
- `docker-compose.yml`
- `supabase/config.toml`
- `scripts/sync-local-supabase.mjs`
- `scripts/local-preview.mjs`

## Observacoes

- `node_modules` e `.next` sao artefatos locais e nao devem ir para o Git.
- O fluxo local nao gera nem aplica a migration de `social listening`.
- Se quiser rodar o app fora do container, use `.env.local` gerado e `npm run dev`.
