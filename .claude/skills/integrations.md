# Skill: Integrations

## Padrão universal

Toda integração segue o ciclo:
1. **Connect** — OAuth flow ou token validation → salva em `workspace_integrations`
2. **Sync** — Pull data da API externa → upsert em tabelas locais
3. **Cron** — Sync diário via `/api/cron/sync-metrics` (06:00 UTC)
4. **Webhook** — Updates real-time (Yampi, ML) com HMAC validation

## Providers

### Meta Ads
- OAuth: Facebook Login → access_token
- Dados: campaigns, ad_sets, ads, insights
- Tabela: `ads_metrics`
- Env: `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`

### Google (Ads + GA4 + Sheets)
- OAuth: Google OAuth2 + Service Account
- Dados: campaigns, metrics, analytics, spreadsheet data
- Tabelas: `ads_metrics`, `ecommerce_metrics`
- Env: `GOOGLE_ADS_*`, `GOOGLE_SERVICE_ACCOUNT_*`, `GOOGLE_SHEETS_ID`

### Yampi
- Auth: Token + Secret Key
- Dados: orders, products, metrics
- Tabelas: `yampi_orders`, `yampi_metrics`
- Webhook: HMAC-SHA256 validation
- Env: `YAMPI_TOKEN`, `YAMPI_SECRET_KEY`, `YAMPI_WEBHOOK_SECRET`
- Multi-tenant: `workspace_integrations.account_id` = yampi alias

### Mercado Livre
- OAuth: ML OAuth2 flow
- Dados: orders, inventory, claims
- Tabelas: `ml_orders`, `ml_inventory`, `ml_claims`
- Webhook: secret validation
- Env: `MERCADOLIVRE_*`, `ML_WEBHOOK_SECRET`

### TikTok
- OAuth: TikTok for Business
- Env: `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`

### Shopify
- Dados: orders, products
- Tabelas: integradas via ecommerce_metrics

## Lib Structure
```
lib/integrations/
├── types.ts         # IntegrationProvider, IntegrationStatus
├── status.ts        # Status resolution logic
├── capabilities.ts  # Provider capability matrix
├── lifecycle.ts     # Connect/disconnect/refresh flows
└── conformance.ts   # Contract validation
```

## Security
- Tokens OAuth armazenados com encryption opcional (AES-256-GCM)
- `TOKEN_ENCRYPTION_KEY` env var (min 32 chars)
- Refresh tokens handled automaticamente
- HMAC validation em todos os webhooks
