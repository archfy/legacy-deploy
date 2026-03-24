export type MetaAction = {
  action_type?: string
  value?: string | number
}

export type MetaInsightRow = {
  date_start?: string
  campaign_id?: string
  campaign_name?: string
  adset_id?: string
  adset_name?: string
  spend?: string | number
  impressions?: string | number
  clicks?: string | number
  cpm?: string | number
  cpc?: string | number
  ctr?: string | number
  actions?: MetaAction[]
  action_values?: MetaAction[]
}

export type MetaInsightsPage = {
  data?: MetaInsightRow[]
  paging?: { next?: string | null }
  error?: {
    type?: string
    code?: number
    error_subcode?: number
    message?: string
    fbtrace_id?: string
  }
}

export type GoogleOAuthTokenResponse = {
  access_token?: string
  refresh_token?: string
  expires_in?: number
  scope?: string
  error?: string | { message?: string }
}

export type GoogleAccessibleCustomersResponse = {
  resourceNames?: string[]
  error?: { message?: string }
}

export type GoogleCustomerDetail = {
  descriptiveName?: string
  currencyCode?: string
  manager?: boolean
}

export type GoogleCustomerAccount = {
  customer_id: string
  name: string
  currency: string
  is_manager: boolean
}

export type GoogleGaqlResult = {
  customerClient?: {
    id?: number | string
    descriptiveName?: string
    currencyCode?: string
    manager?: boolean
  }
}

export type GoogleGaqlResponse = {
  results?: GoogleGaqlResult[]
}

export type GoogleAdsSearchResult = {
  campaign?: {
    id?: string | number
    name?: string
  }
  segments?: {
    date?: string
  }
  metrics?: {
    costMicros?: string | number
    impressions?: string | number
    clicks?: string | number
    conversions?: string | number
    conversionsValue?: string | number
    averageCpm?: string | number
    averageCpc?: string | number
    ctr?: string | number
  }
}

export type GoogleAdsSearchStreamChunk = {
  results?: GoogleAdsSearchResult[]
}

export type GoogleAdsSearchStreamResponse =
  | GoogleAdsSearchStreamChunk[]
  | {
      results?: GoogleAdsSearchResult[]
      error?: { message?: string }
    }

export type GoogleAccountSummaryResponse = {
  accountSummaries?: Array<{
    displayName?: string
    propertySummaries?: Array<{
      property?: string
      displayName?: string
    }>
  }>
}

export type GoogleGa4Property = {
  property_id: string
  display_name: string
  account_name: string
}

export type GoogleIntegrationMetadata = {
  accounts?: GoogleCustomerAccount[]
  ga4_connected?: boolean
  ga4_property_id?: string
  ga4_property_name?: string
  ga4_properties?: GoogleGa4Property[]
  last_sync?: string
  last_ga4_sync?: string
}

export type Ga4RunReportRow = {
  dimensionValues?: Array<{ value?: string }>
  metricValues?: Array<{ value?: string }>
}

export type Ga4RunReportResponse = {
  rows?: Ga4RunReportRow[]
  error?: { message?: string }
}

export type ShopifyLineItem = {
  quantity?: number
}

export type ShopifyOrder = {
  created_at?: string
  subtotal_price?: string | number
  total_price?: string | number
  line_items?: ShopifyLineItem[]
}

export type ShopifyOrdersResponse = {
  orders?: ShopifyOrder[]
}

export type YampiOrderApi = {
  number?: string | number
  id?: string | number
  created_at?: string | { date?: string }
  status_alias?: string
  status?: { data?: { alias?: string } }
  value_total?: string | number
  value_shipment?: string | number
  promocode?: { data?: { code?: string } }
  search?: { data?: { discount_names?: string[] } }
  shipping_address?: { data?: { state?: string; uf?: string } }
  transactions?: { data?: Array<{ payment?: { data?: { alias?: string } } }> }
  items?: {
    data?: Array<{
      product_id?: string | number
      id?: string | number
      quantity?: string | number
      price?: string | number
      item_sku?: string
      name?: string
      sku?: { data?: { title?: string } }
    }>
  }
}

export type YampiOrdersResponse = {
  data?: YampiOrderApi[]
  meta?: {
    pagination?: { last_page?: number }
    last_page?: number
  }
}

export type MercadoLivreIntegrationMetadata = {
  code_verifier?: string
  state?: string
  access_token?: string
  refresh_token?: string
  expires_at?: string
  seller_id?: string
  seller_nickname?: string
  last_claims_sync?: string
  last_inventory_sync?: string
}

export type MercadoLivreOAuthTokenResponse = {
  access_token?: string
  refresh_token?: string
  expires_in?: number
  user_id?: string | number
}

export type MercadoLivreUserProfile = {
  nickname?: string
  first_name?: string
}

export type MercadoLivreSearchResponse = {
  results?: Array<string | number>
  paging?: { total?: number }
}

export type MercadoLivreAttribute = {
  id?: string
  value_name?: string
}

export type MercadoLivreItem = {
  id?: string | number
  seller_sku?: string
  title?: string
  available_quantity?: string | number
  initial_quantity?: string | number
  sold_quantity?: string | number
  price?: string | number
  inventory_id?: string | number
  shipping?: {
    logistic_type?: string
    shipping_option?: { list_cost?: string | number }
  }
  health?: string | number | null
  listing_type_id?: string
  thumbnail?: string
  attributes?: MercadoLivreAttribute[]
}

export type MercadoLivreItemWrapper = {
  body?: MercadoLivreItem
}

export type MercadoLivreClaim = {
  id?: string | number
  claim_id?: string | number
  resource_id?: string | number
  type?: string
  claim_type?: string
  status?: string
  reason?: string
  reason_id?: string
  amount?: string | number
  claim_amount?: string | number
  resolution?: { reason?: string; status?: string }
  resolution_type?: string
  resolution_status?: string
  date_created?: string
  created_at?: string
  players?: Array<{ amount?: string | number }>
}

export type MercadoLivreClaimsSearchResponse = {
  data?: MercadoLivreClaim[]
  results?: MercadoLivreClaim[]
  paging?: { total?: number }
  total?: number
}

export type MercadoLivreOrderItem = {
  item?: {
    id?: string | number
    title?: string
    seller_sku?: string
  }
  quantity?: string | number
  unit_price?: string | number
  sale_fee?: string | number
}

export type MercadoLivreOrder = {
  id?: string | number
  date_created?: string
  total_amount?: string | number
  status?: string
  order_items?: MercadoLivreOrderItem[]
  payments?: Array<{ payment_method_id?: string; status?: string }>
  buyer?: { id?: string | number; nickname?: string }
  shipping?: {
    id?: string | number
    logistic_type?: string
    shipping_option?: { list_cost?: string | number }
  }
  currency_id?: string
}

export type MercadoLivreBillingInfo = {
  charges?: Array<{ name?: string; type?: string; amount?: string | number }>
}

export type MercadoLivreWebhookPayload = {
  topic?: string
  resource?: string
  user_id?: string | number
}
