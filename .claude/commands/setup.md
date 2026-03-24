# /setup — Setup completo do ambiente local

> **CATₓ ATIVO** — Ler `.claude/AGENT-PROTOCOL.md` antes de executar.
> Heartbeat: 10/9. Verbo: CRIO + PLANEJO. Setup = criar ambiente, planejar sequência.
> Ωobj = ambiente local funcional (app rodando + DB acessível + testes passando)
> Ωin = máquina limpa + Docker + Node 20+
> Ωout = .env.local gerado + containers up + app respondendo em localhost:3000
> Ωcrit = curl localhost:3000 retorna 200 + npm test passa
> Cada step = sub-intent. Se step falha → repair CATₓ antes de prosseguir.

Configurar o projeto do zero em uma máquina nova.

## Pré-requisitos
Verificar antes de iniciar:
```bash
node -v       # >= 20
docker -v     # Docker Desktop rodando
git --version # Git instalado
```

## Pipeline

### Step 1: Instalar dependências
```bash
npm install
```

### Step 2: Copiar env
```bash
cp .env.example .env.local
```
Informar ao usuário que precisa preencher as variáveis obrigatórias manualmente se não for usar local preview.

### Step 3: Setup local completo (Supabase + Docker + Seed)
```bash
npm run local:preview:up
```

Isso automaticamente:
- Gera migrations locais a partir das legadas
- Sobe Supabase local via CLI
- Reseta banco com bootstrap
- Gera `.env.local` e `.env.docker` com valores locais
- Compila Next.js em standalone
- Cria usuário admin/demo e workspace
- Sobe app em Docker Compose

### Step 4: Verificar
```bash
curl -s http://localhost:3000/login | head -5
curl -s http://127.0.0.1:54323 | head -5
```

### Step 5: Rodar testes
```bash
npm test
```

## URLs locais
- App: http://localhost:3000
- Supabase Studio: http://127.0.0.1:54323
- Inbucket (emails): http://127.0.0.1:54324

## Credenciais demo
- Email: `admin@local.brandlegacy.test`
- Senha: `BrandLegacy123!`
