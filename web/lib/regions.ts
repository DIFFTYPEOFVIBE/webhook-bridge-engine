export interface RegionInfo {
  slug: string;
  name: string;
  countryCode: string;
  flag: string;
  currency: string;
  currencySymbol: string;
  regionHub: string;
  edgeLatencyMs: number;
  complianceTitle: string;
  complianceSummary: string;
  localRails: string[];
  keyTechnicalChallenge: string;
  recommendedRecipes: { slug: string; name: string }[];
  sampleTransformationCode: string;
}

export const REGIONS_CATALOG: Record<string, RegionInfo> = {
  germany: {
    slug: "germany",
    name: "Germany & European Union",
    countryCode: "DE",
    flag: "🇩🇪",
    currency: "EUR",
    currencySymbol: "€",
    regionHub: "Frankfurt (eu-central-1)",
    edgeLatencyMs: 4.2,
    complianceTitle: "GDPR Article 28 & EU Data Boundary",
    complianceSummary:
      "Automated payload PII sanitization and guaranteed EU data residency routing via Frankfurt edge nodes to prevent Schrems II cross-border penalties.",
    localRails: [
      "SEPA Direct Debit (charge.pending → charge.succeeded)",
      "iDEAL (payment_intent.requires_action)",
      "SOFORT & Giropay async settlement",
    ],
    keyTechnicalChallenge:
      "SEPA Direct Debit webhooks settle asynchronously over 3–5 banking days. Inbound listeners must implement idempotent charge.pending states and avoid premature order fulfillment.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (EU Alerts)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL (VAT Splitting)" },
      { slug: "hubspot-to-postgres", name: "HubSpot to PostgreSQL (GDPR Filtered)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Google Sheets" },
    ],
    sampleTransformationCode: `def transform_eu_webhook(payload: dict) -> dict:
    charge = payload.get("data", {}).get("object", {})
    return {
        "event_id": payload.get("id"),
        "country": "DE",
        "currency": charge.get("currency", "eur").upper(),
        "amount_net": charge.get("amount", 0) / 100.0,
        "is_sepa": charge.get("payment_method_details", {}).get("type") == "sepa_debit",
        "settled": charge.get("status") == "succeeded",
        "vat_reverse_charge": charge.get("customer_tax_exempt") == "reverse",
    }`,
  },
  brazil: {
    slug: "brazil",
    name: "Brazil",
    countryCode: "BR",
    flag: "🇧🇷",
    currency: "BRL",
    currencySymbol: "R$",
    regionHub: "São Paulo (sa-east-1)",
    edgeLatencyMs: 9.4,
    complianceTitle: "LGPD & BACEN Resolução BCB Nº 1/2020",
    complianceSummary:
      "Full compliance with Lei Geral de Proteção de Dados (LGPD) and Central Bank of Brazil (BACEN) PIX webhook delivery requirements with cryptographic checksums.",
    localRails: [
      "PIX Instant Payments (cob.paga / pix.received)",
      "Boleto Bancário (boleto.generated → boleto.paid)",
      "Cartão Nacional (installments)",
    ],
    keyTechnicalChallenge:
      "PIX webhooks demand sub-second acknowledgement. Downstream downtime during peak flash sales leads to dropped payments unless buffered through a guaranteed retry proxy.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (PIX Alerts)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets (BRL Orders)" },
      { slug: "hubspot-to-postgres", name: "HubSpot to PostgreSQL (LGPD Safe)" },
      { slug: "chargebee-to-slack", name: "Chargebee to Slack" },
    ],
    sampleTransformationCode: `import re

def transform_pix_webhook(payload: dict) -> dict:
    data = payload.get("pix", [{}])[0]
    raw_cpf = data.get("devedor", {}).get("cpf", "")
    masked_cpf = re.sub(r"(\\d{3})\\d{5}(\\d{3})", r"\\1.***.***-\\2", raw_cpf)
    return {
        "txid": data.get("txid"),
        "end_to_end_id": data.get("endToEndId"),
        "amount_brl": float(data.get("valor", "0.00")),
        "payer_name": data.get("devedor", {}).get("nome"),
        "payer_cpf_masked": masked_cpf,
        "paid_at": data.get("horario"),
    }`,
  },
  "united-kingdom": {
    slug: "united-kingdom",
    name: "United Kingdom",
    countryCode: "GB",
    flag: "🇬🇧",
    currency: "GBP",
    currencySymbol: "£",
    regionHub: "London (eu-west-2)",
    edgeLatencyMs: 5.1,
    complianceTitle: "UK GDPR & Data Protection Act 2018",
    complianceSummary:
      "UK adequacy-certified webhook proxy with automated 20% VAT line-item extraction and Bacs Direct Debit failure retry tracking.",
    localRails: [
      "Bacs Direct Debit (mandate.active → charge.succeeded)",
      "Faster Payments Service (FPS Open Banking)",
      "CHAPS high-value transfers",
    ],
    keyTechnicalChallenge:
      "Bacs Direct Debit mandates require 3 working days advance notice. Webhooks must isolate mandate creation from payment execution to avoid double-debiting.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (Bacs Alerts)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL (VAT Calc)" },
      { slug: "paddle-to-slack", name: "Paddle to Slack" },
      { slug: "chargebee-to-hubspot", name: "Chargebee to HubSpot" },
    ],
    sampleTransformationCode: `def transform_uk_invoice(payload: dict) -> dict:
    obj = payload.get("data", {}).get("object", {})
    total_pence = obj.get("total", 0)
    net_pence = round(total_pence / 1.20)
    return {
        "invoice_id": obj.get("id"),
        "customer": obj.get("customer_name"),
        "total_gbp": total_pence / 100.0,
        "net_gbp": net_pence / 100.0,
        "vat_gbp": (total_pence - net_pence) / 100.0,
        "is_bacs": obj.get("collection_method") == "send_invoice",
    }`,
  },
  japan: {
    slug: "japan",
    name: "Japan",
    countryCode: "JP",
    flag: "🇯🇵",
    currency: "JPY",
    currencySymbol: "¥",
    regionHub: "Tokyo (ap-northeast-1)",
    edgeLatencyMs: 6.8,
    complianceTitle: "APPI (Act on the Protection of Personal Information)",
    complianceSummary:
      "Zero-decimal currency mathematical normalization (1 JPY = 1 integer) and Konbini convenience store delayed cash payment webhook buffering.",
    localRails: [
      "Konbini Cash Payments (convenience store settlement)",
      "Pay-easy multi-channel bank transfers",
      "JCB / Visa zero-decimal transactions",
    ],
    keyTechnicalChallenge:
      "Japanese Yen (JPY) does not use decimal subdivisions. Webhook processors that divide by 100 corrupt JPY totals by 100x. Konbini cash payments also settle asynchronously up to 72 hours later.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (JPY Fixed)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets (JPY Accounting)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL" },
      { slug: "github-to-slack", name: "GitHub to Slack" },
    ],
    sampleTransformationCode: `ZERO_DECIMAL = {"JPY", "KRW", "VND"}

def transform_jpy_payment(payload: dict) -> dict:
    charge = payload.get("data", {}).get("object", {})
    curr = charge.get("currency", "jpy").upper()
    raw = charge.get("amount", 0)
    amt = raw if curr in ZERO_DECIMAL else (raw / 100.0)
    konbini = charge.get("payment_method_details", {}).get("konbini", {})
    return {
        "charge_id": charge.get("id"),
        "currency": curr,
        "amount": amt,
        "is_konbini": bool(konbini),
        "konbini_store": konbini.get("store"),
    }`,
  },
  "united-states": {
    slug: "united-states",
    name: "United States",
    countryCode: "US",
    flag: "🇺🇸",
    currency: "USD",
    currencySymbol: "$",
    regionHub: "Northern Virginia (us-east-1)",
    edgeLatencyMs: 2.1,
    complianceTitle: "SOC 2 Type II & HIPAA / CCPA Ready",
    complianceSummary:
      "Sub-millisecond North American backbone routing with automated redaction of sensitive cardholder details and electronic protected health information (ePHI).",
    localRails: [
      "ACH Direct Debit (charge.pending → charge.succeeded)",
      "FedNow & RTP instant settlement",
      "Stripe Link 1-click checkout",
    ],
    keyTechnicalChallenge:
      "ACH returns (e.g. R01 insufficient funds, R02 account closed) arrive via webhooks up to 5 business days after authorization. Micro-deposit verifications require dual-event reconciliation.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (ACH Failure Alerts)" },
      { slug: "hubspot-to-postgres", name: "HubSpot to PostgreSQL" },
      { slug: "clerk-to-supabase", name: "Clerk to Supabase (Auth Sync)" },
      { slug: "twilio-to-slack", name: "Twilio to Slack (SMS Logs)" },
    ],
    sampleTransformationCode: `ACH_RETURN_MAP = {
    "R01": "Insufficient Funds",
    "R02": "Account Closed",
    "R07": "Authorization Revoked",
}

def transform_ach_webhook(payload: dict) -> dict:
    evt = payload.get("type")
    charge = payload.get("data", {}).get("object", {})
    code = charge.get("failure_code")
    return {
        "event_id": payload.get("id"),
        "customer_id": charge.get("customer"),
        "amount_usd": charge.get("amount", 0) / 100.0,
        "is_ach_failure": evt == "charge.failed" and bool(code),
        "ach_code": code,
        "ach_reason": ACH_RETURN_MAP.get(code, "Other ACH Failure"),
    }`,
  },
  india: {
    slug: "india",
    name: "India",
    countryCode: "IN",
    flag: "🇮🇳",
    currency: "INR",
    currencySymbol: "₹",
    regionHub: "Mumbai (ap-south-1)",
    edgeLatencyMs: 7.9,
    complianceTitle: "RBI Data Localization & e-Mandate Framework",
    complianceSummary:
      "Reserve Bank of India (RBI) compliant local payment event processing with automated Recurring UPI e-Mandate pre-debit notification lifecycle webhooks.",
    localRails: [
      "UPI AutoPay (upi.mandate.active / paused / revoked)",
      "Razorpay & PayU webhook streaming",
      "NetBanking & RuPay card networks",
    ],
    keyTechnicalChallenge:
      "Under RBI e-mandate guidelines, recurring debits require a 24-hour pre-debit notification webhook trigger. Dropping this webhook causes bank rejection of subscription renewal.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (UPI Notifications)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL (INR Ledger)" },
      { slug: "hubspot-to-postgres", name: "HubSpot to PostgreSQL" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets (INR Orders)" },
    ],
    sampleTransformationCode: `def transform_upi_mandate(payload: dict) -> dict:
    ent = payload.get("payload", {}).get("mandate", {}).get("entity", {})
    return {
        "mandate_id": ent.get("id"),
        "vpa": ent.get("vpa"),
        "max_amount_inr": ent.get("max_amount", 0) / 100.0,
        "status": ent.get("status"),
        "next_debit_date": ent.get("next_debit_date"),
        "requires_pre_debit_24h": True,
    }`,
  },
  canada: {
    slug: "canada",
    name: "Canada",
    countryCode: "CA",
    flag: "🇨🇦",
    currency: "CAD",
    currencySymbol: "C$",
    regionHub: "Montreal (ca-central-1)",
    edgeLatencyMs: 3.8,
    complianceTitle: "PIPEDA & Quebec Law 25",
    complianceSummary:
      "Strict provincial data residency compliance with automated multi-tier Canadian tax splitting (GST, HST, PST, QST) and Interac e-Transfer status webhooks.",
    localRails: [
      "Interac e-Transfer (transfer.completed)",
      "Pre-Authorized Debit PAD (charge.pending)",
      "Stripe CAD domestic credit card settlement",
    ],
    keyTechnicalChallenge:
      "Canadian sales require multi-jurisdictional tax splitting (5% GST up to 15% combined HST/QST depending on customer province). Webhook listeners must parse provincial addresses before tax ledger insertion.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (CAD Alerts)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets (Canadian Tax)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL" },
      { slug: "hubspot-to-postgres", name: "HubSpot to PostgreSQL (PIPEDA)" },
    ],
    sampleTransformationCode: `PROVINCIAL_TAX = {"ON": 0.13, "QC": 0.14975, "BC": 0.12, "AB": 0.05}

def transform_canada_order(payload: dict) -> dict:
    obj = payload.get("data", {}).get("object", {})
    prov = obj.get("shipping", {}).get("address", {}).get("state", "AB")
    rate = PROVINCIAL_TAX.get(prov, 0.05)
    amt = obj.get("amount", 0) / 100.0
    return {
        "order_id": obj.get("id"),
        "currency": "CAD",
        "province": prov,
        "total_cad": amt,
        "tax_est": round(amt * rate, 2),
        "is_interac": obj.get("payment_method_details", {}).get("type") == "interac",
    }`,
  },
  australia: {
    slug: "australia",
    name: "Australia",
    countryCode: "AU",
    flag: "🇦🇺",
    currency: "AUD",
    currencySymbol: "A$",
    regionHub: "Sydney (ap-southeast-2)",
    edgeLatencyMs: 5.4,
    complianceTitle: "Privacy Act 1988 & Consumer Data Right (CDR)",
    complianceSummary:
      "Compliant Australian edge routing with automated 10% GST line-item extraction for Xero / MYOB reconciliation and PayID instant payment webhook listeners.",
    localRails: [
      "PayID & Osko instant settlement",
      "BECS Direct Debit (charge.pending → charge.succeeded)",
      "Afterpay & Zip BNPL status webhooks",
    ],
    keyTechnicalChallenge:
      "Australian tax law requires strict 10% GST extraction on taxable supplies. Inbound webhooks streaming to accounting databases must isolate tax-free vs. GST components.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (AUD Alerts)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL (GST Ledger)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets (AUD Orders)" },
      { slug: "chargebee-to-slack", name: "Chargebee to Slack" },
    ],
    sampleTransformationCode: `def transform_australia_invoice(payload: dict) -> dict:
    obj = payload.get("data", {}).get("object", {})
    total_cents = obj.get("total", 0)
    net_cents = round(total_cents / 1.10)
    return {
        "invoice_id": obj.get("id"),
        "currency": "AUD",
        "total_aud": total_cents / 100.0,
        "net_aud": net_cents / 100.0,
        "gst_aud": (total_cents - net_cents) / 100.0,
        "is_becs": obj.get("payment_method_details", {}).get("type") == "au_becs_debit",
    }`,
  },
  france: {
    slug: "france",
    name: "France",
    countryCode: "FR",
    flag: "🇫🇷",
    currency: "EUR",
    currencySymbol: "€",
    regionHub: "Paris (eu-west-3)",
    edgeLatencyMs: 4.5,
    complianceTitle: "CNIL Data Privacy & Factur-X Standard",
    complianceSummary:
      "Strict French CNIL personal data sovereignty routing with dual CB (Cartes Bancaires) network settlement and e-invoicing Factur-X data structures.",
    localRails: [
      "Cartes Bancaires (CB network routing)",
      "SEPA Direct Debit & Credit Transfer",
      "Alma & Klarna installment settlement",
    ],
    keyTechnicalChallenge:
      "Cartes Bancaires (CB) is the dominant payment network in France. Webhooks must differentiate domestic CB clearing from standard Visa/Mastercard transactions for lower interchange accounting.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (CB Alerts)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL" },
      { slug: "hubspot-to-postgres", name: "HubSpot to PostgreSQL (CNIL Safe)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets" },
    ],
    sampleTransformationCode: `def transform_french_charge(payload: dict) -> dict:
    obj = payload.get("data", {}).get("object", {})
    card = obj.get("payment_method_details", {}).get("card", {})
    return {
        "charge_id": obj.get("id"),
        "currency": "EUR",
        "amount_eur": obj.get("amount", 0) / 100.0,
        "network": card.get("network"),
        "is_cb": "cartes_bancaires" in card.get("available_payout_methods", []),
        "country": "FR",
    }`,
  },
  netherlands: {
    slug: "netherlands",
    name: "Netherlands",
    countryCode: "NL",
    flag: "🇳🇱",
    currency: "EUR",
    currencySymbol: "€",
    regionHub: "Amsterdam (eu-west-1)",
    edgeLatencyMs: 3.9,
    complianceTitle: "Dutch DPA (AP) & European Data Sovereignty",
    complianceSummary:
      "High-throughput edge ingestion in Amsterdam with native iDEAL 2.0 biometric and QR payment state synchronization and SEPA Credit routing.",
    localRails: [
      "iDEAL 2.0 (payment_intent.succeeded / action_required)",
      "SEPA Direct Debit (reversal & chargeback tracking)",
      "Bancontact cross-border clearing",
    ],
    keyTechnicalChallenge:
      "iDEAL represents over 60% of all Dutch e-commerce checkouts. iDEAL webhooks require real-time redirection callbacks and synchronous webhook state mapping to unlock digital access.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (iDEAL Alerts)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL (EUR Ledger)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets" },
      { slug: "hubspot-to-postgres", name: "HubSpot to PostgreSQL" },
    ],
    sampleTransformationCode: `def transform_ideal_payment(payload: dict) -> dict:
    obj = payload.get("data", {}).get("object", {})
    details = obj.get("payment_method_details", {})
    return {
        "payment_id": obj.get("id"),
        "currency": "EUR",
        "amount_eur": obj.get("amount", 0) / 100.0,
        "is_ideal": details.get("type") == "ideal",
        "ideal_bank": details.get("ideal", {}).get("bank"),
        "status": obj.get("status"),
    }`,
  },
  singapore: {
    slug: "singapore",
    name: "Singapore",
    countryCode: "SG",
    flag: "🇸🇬",
    currency: "SGD",
    currencySymbol: "S$",
    regionHub: "Singapore (ap-southeast-1)",
    edgeLatencyMs: 4.1,
    complianceTitle: "Personal Data Protection Act (PDPA)",
    complianceSummary:
      "Southeast Asia central ingress node with automated PayNow QR dynamic status processing, GrabPay mobile wallet ingestion, and FAST real-time settlement.",
    localRails: [
      "PayNow Dynamic QR (payment.succeeded)",
      "GrabPay & ShopeePay mobile wallet webhooks",
      "FAST (Fast And Secure Transfers) clearing",
    ],
    keyTechnicalChallenge:
      "PayNow QR codes generate asynchronous webhooks when scanned by any participating retail banking app. Webhook routing must deduplicate parallel customer bank notifications.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (PayNow Alerts)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL (SGD Ledger)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets" },
      { slug: "clerk-to-supabase", name: "Clerk to Supabase (PDPA Compliant)" },
    ],
    sampleTransformationCode: `def transform_paynow_event(payload: dict) -> dict:
    charge = payload.get("data", {}).get("object", {})
    method = charge.get("payment_method_details", {})
    return {
        "charge_id": charge.get("id"),
        "currency": "SGD",
        "amount_sgd": charge.get("amount", 0) / 100.0,
        "is_paynow": method.get("type") == "paynow",
        "reference": method.get("paynow", {}).get("reference"),
        "paid": charge.get("status") == "succeeded",
    }`,
  },
  "south-korea": {
    slug: "south-korea",
    name: "South Korea",
    countryCode: "KR",
    flag: "🇰🇷",
    currency: "KRW",
    currencySymbol: "₩",
    regionHub: "Seoul (ap-northeast-2)",
    edgeLatencyMs: 6.2,
    complianceTitle: "PIPA (Personal Information Protection Act)",
    complianceSummary:
      "Zero-decimal Korean Won (KRW) normalization with automated KakaoPay, Toss Payments, and Naver Pay mobile super-app payment webhook adapters.",
    localRails: [
      "KakaoPay & Naver Pay mobile payments",
      "Toss Payments instant bank transfers",
      "Domestic Korean card networks (Shinhan, Hyundai, Samsung)",
    ],
    keyTechnicalChallenge:
      "Korean Won (KRW) is a zero-decimal currency (10,000 KRW = 10,000 integer). Dividing by 100 corrupts Korean ledger balances by 100x. Korean privacy law (PIPA) also requires residential number masking.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (KRW Fixed)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets (KRW Accounting)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL" },
      { slug: "github-to-slack", name: "GitHub to Slack" },
    ],
    sampleTransformationCode: `ZERO_DECIMAL = {"KRW", "JPY", "VND"}

def transform_korean_payment(payload: dict) -> dict:
    charge = payload.get("data", {}).get("object", {})
    curr = charge.get("currency", "krw").upper()
    raw = charge.get("amount", 0)
    amt = raw if curr in ZERO_DECIMAL else (raw / 100.0)
    return {
        "charge_id": charge.get("id"),
        "currency": curr,
        "amount_krw": amt,
        "paid": charge.get("status") == "succeeded",
    }`,
  },
  spain: {
    slug: "spain",
    name: "Spain",
    countryCode: "ES",
    flag: "🇪🇸",
    currency: "EUR",
    currencySymbol: "€",
    regionHub: "Madrid (eu-south-2)",
    edgeLatencyMs: 3.7,
    complianceTitle: "AEPD & Ley Crea y Crece B2B E-Invoicing",
    complianceSummary:
      "Automated Bizum instant mobile payment state synchronization, mandatory Spanish B2B electronic invoice metadata extraction, and SEPA Credit routing.",
    localRails: [
      "Bizum P2B instant payments (bizum.payment_ok)",
      "Redsys & Santander virtual POS gateways",
      "SEPA Direct Debit & Credit Transfers",
    ],
    keyTechnicalChallenge:
      "Bizum dominates Spanish mobile checkouts with sub-3-second customer confirmation timeouts. Webhook handlers must confirm status events asynchronously without blocking checkout flows.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (Bizum Alerts)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL (EUR Ledger)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets" },
      { slug: "hubspot-to-postgres", name: "HubSpot to PostgreSQL (AEPD Safe)" },
    ],
    sampleTransformationCode: `def transform_bizum_payment(payload: dict) -> dict:
    charge = payload.get("data", {}).get("object", {})
    details = charge.get("payment_method_details", {})
    return {
        "charge_id": charge.get("id"),
        "currency": "EUR",
        "amount_eur": charge.get("amount", 0) / 100.0,
        "is_bizum": details.get("type") == "bizum",
        "status": charge.get("status"),
    }`,
  },
  italy: {
    slug: "italy",
    name: "Italy",
    countryCode: "IT",
    flag: "🇮🇹",
    currency: "EUR",
    currencySymbol: "€",
    regionHub: "Milan (eu-south-1)",
    edgeLatencyMs: 3.9,
    complianceTitle: "Garante Privacy & FatturaPA SDI Invoicing",
    complianceSummary:
      "Compliant Italian edge routing with mandatory Agenzia delle Entrate SDI transmission metadata parsing (Codice Destinatario, PEC) and Satispay status webhooks.",
    localRails: [
      "Satispay mobile wallet payments",
      "Bancomat Pay domestic debit network",
      "PostePay & SEPA Direct Debit",
    ],
    keyTechnicalChallenge:
      "Italian B2B transactions mandate electronic invoice XML dispatch to the national SDI interchange. Inbound webhooks must extract Codice Destinatario or PEC email to trigger tax clearing.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (SDI Alerts)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL (FatturaPA)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets" },
      { slug: "chargebee-to-hubspot", name: "Chargebee to HubSpot" },
    ],
    sampleTransformationCode: `def transform_italian_invoice(payload: dict) -> dict:
    obj = payload.get("data", {}).get("object", {})
    meta = obj.get("metadata", {})
    return {
        "invoice_id": obj.get("id"),
        "currency": "EUR",
        "amount_eur": obj.get("total", 0) / 100.0,
        "sdi_code": meta.get("sdi_code", "0000000"),
        "pec_email": meta.get("pec_email"),
        "ready_for_sdi": bool(meta.get("sdi_code") or meta.get("pec_email")),
    }`,
  },
  mexico: {
    slug: "mexico",
    name: "Mexico",
    countryCode: "MX",
    flag: "🇲🇽",
    currency: "MXN",
    currencySymbol: "$",
    regionHub: "Querétaro (mx-central-1)",
    edgeLatencyMs: 6.1,
    complianceTitle: "LFPDPPP & SAT CFDI 4.0 Standard",
    complianceSummary:
      "Automated 24/7 SPEI real-time bank transfer reconciliation, OXXO Pay convenience voucher delayed cash settlement, and SAT CFDI 4.0 electronic invoicing.",
    localRails: [
      "SPEI instant bank transfers (clabe.transfer_received)",
      "OXXO Pay cash voucher settlement (oxxo.paid)",
      "CoDi QR code & domestic debit cards",
    ],
    keyTechnicalChallenge:
      "OXXO cash payment vouchers settle with delays of 24–48 hours upon retail deposit, while SPEI transfers settle in seconds. Inbound webhooks must support dual asynchronous lifecycle states.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (SPEI/OXXO Alerts)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets (MXN Ledger)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL" },
      { slug: "hubspot-to-postgres", name: "HubSpot to PostgreSQL" },
    ],
    sampleTransformationCode: `def transform_mexico_webhook(payload: dict) -> dict:
    charge = payload.get("data", {}).get("object", {})
    details = charge.get("payment_method_details", {})
    return {
        "charge_id": charge.get("id"),
        "currency": "MXN",
        "amount_mxn": charge.get("amount", 0) / 100.0,
        "is_spei": details.get("type") == "customer_balance",
        "is_oxxo": details.get("type") == "oxxo",
        "paid": charge.get("status") == "succeeded",
    }`,
  },
  switzerland: {
    slug: "switzerland",
    name: "Switzerland",
    countryCode: "CH",
    flag: "🇨🇭",
    currency: "CHF",
    currencySymbol: "CHF",
    regionHub: "Zurich (eu-central-2)",
    edgeLatencyMs: 3.2,
    complianceTitle: "FADP (Federal Act on Data Protection) & FINMA",
    complianceSummary:
      "Strict Swiss non-EU banking secrecy compliance with automated TWINT mobile payment tokenization and Swiss QR-Bill structured billing reference extraction.",
    localRails: [
      "TWINT mobile payments (twint.payment.authorized)",
      "Swiss QR-Bill (QR-Rechnung structured reference)",
      "PostFinance e-finance transfers",
    ],
    keyTechnicalChallenge:
      "Switzerland enforces non-EU data boundary rules under the revised FADP. TWINT mobile payments power over 75% of domestic transactions and require low-latency cryptographic token validation.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (TWINT Alerts)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL (CHF Ledger)" },
      { slug: "paddle-to-slack", name: "Paddle to Slack" },
      { slug: "hubspot-to-postgres", name: "HubSpot to PostgreSQL (FADP)" },
    ],
    sampleTransformationCode: `def transform_swiss_payment(payload: dict) -> dict:
    obj = payload.get("data", {}).get("object", {})
    details = obj.get("payment_method_details", {})
    return {
        "payment_id": obj.get("id"),
        "currency": "CHF",
        "amount_chf": obj.get("amount", 0) / 100.0,
        "is_twint": details.get("type") == "twint",
        "paid": obj.get("status") == "succeeded",
    }`,
  },
  sweden: {
    slug: "sweden",
    name: "Sweden",
    countryCode: "SE",
    flag: "🇸🇪",
    currency: "SEK",
    currencySymbol: "kr",
    regionHub: "Stockholm (eu-north-1)",
    edgeLatencyMs: 3.5,
    complianceTitle: "IMY Data Authority & Nordic Cloud Standard",
    complianceSummary:
      "Nordic data privacy standard with automated Swish peer-to-merchant instant payment webhook callbacks and Klarna BNPL status event tracking.",
    localRails: [
      "Swish instant mobile payments (swish.payment.successful)",
      "Klarna installment & pay-later webhooks",
      "Autogiro direct debit clearing",
    ],
    keyTechnicalChallenge:
      "Sweden operates as a nearly cashless society where Swish powers instant mobile retail. Webhooks must process callbacks in real-time to avoid customer mobile terminal timeout.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (Swish Alerts)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL (SEK Accounting)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets" },
      { slug: "clerk-to-supabase", name: "Clerk to Supabase (IMY Compliant)" },
    ],
    sampleTransformationCode: `def transform_swish_payment(payload: dict) -> dict:
    obj = payload.get("data", {}).get("object", {})
    details = obj.get("payment_method_details", {})
    return {
        "payment_id": obj.get("id"),
        "currency": "SEK",
        "amount_sek": obj.get("amount", 0) / 100.0,
        "is_swish": details.get("type") == "swish",
        "paid": obj.get("status") == "succeeded",
    }`,
  },
  poland: {
    slug: "poland",
    name: "Poland",
    countryCode: "PL",
    flag: "🇵🇱",
    currency: "PLN",
    currencySymbol: "zł",
    regionHub: "Warsaw (eu-central-1 proxy)",
    edgeLatencyMs: 4.8,
    complianceTitle: "UODO & KSeF National E-Invoicing",
    complianceSummary:
      "High-speed Polish edge routing with automated BLIK 6-digit code authorization lifecycle hooks, Przelewy24 (P24) integration, and KSeF e-invoicing data structures.",
    localRails: [
      "BLIK 6-digit one-time code authorization",
      "Przelewy24 (P24 instant bank transfers)",
      "PayU Poland & domestic clearing",
    ],
    keyTechnicalChallenge:
      "BLIK webhooks require customer in-app mobile banking approval within 120 seconds. Inbound webhooks must support sub-50ms acknowledgement and idempotency locks.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (BLIK Alerts)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL (PLN Ledger)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets" },
      { slug: "hubspot-to-postgres", name: "HubSpot to PostgreSQL" },
    ],
    sampleTransformationCode: `def transform_blik_payment(payload: dict) -> dict:
    charge = payload.get("data", {}).get("object", {})
    details = charge.get("payment_method_details", {})
    return {
        "charge_id": charge.get("id"),
        "currency": "PLN",
        "amount_pln": charge.get("amount", 0) / 100.0,
        "is_blik": details.get("type") == "blik",
        "status": charge.get("status"),
    }`,
  },
  ireland: {
    slug: "ireland",
    name: "Ireland",
    countryCode: "IE",
    flag: "🇮🇪",
    currency: "EUR",
    currencySymbol: "€",
    regionHub: "Dublin (eu-west-1)",
    edgeLatencyMs: 2.9,
    complianceTitle: "Irish DPC & European Tech HQ Nexus",
    complianceSummary:
      "Sub-3ms routing in Dublin with automated Revolut Pay checkout events, SEPA Instant transfers, and Irish DPC international data transfer adequacy compliance.",
    localRails: [
      "Revolut Pay (1-click merchant checkout)",
      "SEPA Instant Credit Transfers",
      "Domestic Irish Visa / Mastercard clearing",
    ],
    keyTechnicalChallenge:
      "Dublin hosts the EMEA headquarters for major SaaS platforms. Inbound webhooks must support high-throughput bursts while maintaining compliant European audit retention.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (Dublin Alerts)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL" },
      { slug: "hubspot-to-postgres", name: "HubSpot to PostgreSQL" },
      { slug: "paddle-to-slack", name: "Paddle to Slack" },
    ],
    sampleTransformationCode: `def transform_ireland_payment(payload: dict) -> dict:
    charge = payload.get("data", {}).get("object", {})
    return {
        "charge_id": charge.get("id"),
        "currency": "EUR",
        "amount_eur": charge.get("amount", 0) / 100.0,
        "country": "IE",
        "hub": "eu-west-1",
        "paid": charge.get("status") == "succeeded",
    }`,
  },
  "new-zealand": {
    slug: "new-zealand",
    name: "New Zealand",
    countryCode: "NZ",
    flag: "🇳🇿",
    currency: "NZD",
    currencySymbol: "NZ$",
    regionHub: "Auckland (ap-southeast-4)",
    edgeLatencyMs: 5.8,
    complianceTitle: "Privacy Act 2020 & 15% GST Extraction",
    complianceSummary:
      "Auckland edge ingestion with automated New Zealand 15% GST tax splitting, Account2Account (A2A) payment hooks, and Online EFTPOS listeners.",
    localRails: [
      "Account2Account (A2A bank transfers)",
      "Online EFTPOS (payment.settled)",
      "POLi Payments internet banking",
    ],
    keyTechnicalChallenge:
      "New Zealand enforces 15% GST on all remote services. Inbound invoice webhooks must split gross amounts into net and GST components before ledger insertion.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (NZD Alerts)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL (15% GST)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets" },
      { slug: "chargebee-to-slack", name: "Chargebee to Slack" },
    ],
    sampleTransformationCode: `def transform_nz_order(payload: dict) -> dict:
    obj = payload.get("data", {}).get("object", {})
    total_cents = obj.get("total", 0)
    net_cents = round(total_cents / 1.15)
    return {
        "order_id": obj.get("id"),
        "currency": "NZD",
        "total_nzd": total_cents / 100.0,
        "net_nzd": net_cents / 100.0,
        "gst_15_nzd": (total_cents - net_cents) / 100.0,
        "paid": obj.get("status") == "paid",
    }`,
  },
};

export function getLocalizedRecipeGuidance(
  recipe: { source_slug: string; target_slug: string; source_name: string; target_name: string },
  region: RegionInfo
) {
  const isBilling = ["stripe", "shopify", "paddle", "chargebee"].includes(recipe.source_slug);
  const isCrm = ["hubspot", "pipedrive", "salesforce", "zoho"].includes(recipe.source_slug);

  let localizedChallenge = region.keyTechnicalChallenge;
  const localizedCode = region.sampleTransformationCode;

  if (isBilling) {
    localizedChallenge = `When routing ${recipe.source_name} to ${recipe.target_name} in ${region.name}, payloads must account for ${region.currency} currency math and ${region.localRails[0]}. Dropped status events break downstream fulfillment.`;
  } else if (isCrm) {
    localizedChallenge = `Syncing ${recipe.source_name} contact and pipeline records to ${recipe.target_name} within ${region.name} requires strict compliance with ${region.complianceTitle}. PII must be routed through domestic ${region.regionHub} edge nodes.`;
  }

  return {
    localizedChallenge,
    localizedCode,
  };
}

