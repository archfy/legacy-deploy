# /status — Health check rápido do projeto

> **Protocolo: Intake → Armed → Proof → Exec** (`.claude/AGENT-PROTOCOL.md`)
> INTAKE: absorver tarefa "status" → congelar Ω → b=1
> ARMED: resolver f(x)=1+x/10 → heartbeat=10/9 → desbloquear execução
> Verbo: VERIFICO. Ωobj = visão rápida da saúde do projeto
> Ωcrit = cada check retorna estado observável (✓/✗/○)
> Output DEVE conter TaskResult + Proof₁₀/₉.

Verificação rápida sem build completo.

```bash
echo "═══ Git ═══"
git branch --show-current
git log --oneline -3
git status -s

echo "═══ Node/NPM ═══"
node -v
npm -v

echo "═══ Deps ═══"
test -d node_modules && echo "✓ node_modules exists" || echo "✗ node_modules MISSING — run npm install"

echo "═══ Env ═══"
test -f .env.local && echo "✓ .env.local exists" || echo "⚠ .env.local missing"
test -f .env.docker && echo "✓ .env.docker exists" || echo "○ .env.docker missing (optional)"

echo "═══ Docker ═══"
docker compose ps 2>/dev/null || echo "○ No containers running"

echo "═══ Supabase ═══"
npx supabase status 2>/dev/null || echo "○ Supabase local not running"

echo "═══ Files ═══"
find app -name "*.ts" -o -name "*.tsx" | wc -l | xargs -I{} echo "  App files: {}"
find lib -name "*.ts" -o -name "*.tsx" | wc -l | xargs -I{} echo "  Lib files: {}"
find __tests__ -name "*.test.*" | wc -l | xargs -I{} echo "  Test files: {}"
find components -name "*.tsx" | wc -l | xargs -I{} echo "  Components: {}"
ls supabase/migration_v*.sql | wc -l | xargs -I{} echo "  Migrations: {}"
```