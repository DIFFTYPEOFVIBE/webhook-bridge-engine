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
  belgium: {
    slug: "belgium",
    name: "Belgium",
    countryCode: "BE",
    flag: "🇧🇪",
    currency: "EUR",
    currencySymbol: "€",
    regionHub: "Brussels (eu-west-1 proxy)",
    edgeLatencyMs: 3.4,
    complianceTitle: "APD / GBA Data Protection & Bancontact Standard",
    complianceSummary:
      "Automated Bancontact 3D-Secure debit settlement, Payconiq mobile QR processing, and Belgian APD data sovereignty compliance.",
    localRails: ["Bancontact (dominant Belgian debit scheme)", "Payconiq mobile QR payments", "SEPA Direct Debit & Credit"],
    keyTechnicalChallenge: "Bancontact represents over 80% of all Belgian debit transactions. Inbound webhooks must confirm instant 3DS authentication without timing out.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (Bancontact Alerts)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL (EUR Ledger)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets" },
      { slug: "hubspot-to-postgres", name: "HubSpot to PostgreSQL" },
    ],
    sampleTransformationCode: `def transform_bancontact_payment(payload: dict) -> dict:
    charge = payload.get("data", {}).get("object", {})
    return {
        "charge_id": charge.get("id"),
        "currency": "EUR",
        "amount_eur": charge.get("amount", 0) / 100.0,
        "is_bancontact": charge.get("payment_method_details", {}).get("type") == "bancontact",
        "paid": charge.get("status") == "succeeded",
    }`,
  },
  austria: {
    slug: "austria",
    name: "Austria",
    countryCode: "AT",
    flag: "🇦🇹",
    currency: "EUR",
    currencySymbol: "€",
    regionHub: "Vienna (eu-central-1 proxy)",
    edgeLatencyMs: 3.8,
    complianceTitle: "DSB (Datenschutzbehörde) & EPS Standard",
    complianceSummary:
      "Vienna edge proxy with native EPS (Electronic Payment Standard) bank transfer verification and Austrian reverse-charge VAT math.",
    localRails: ["EPS (Electronic Payment Standard)", "SEPA Direct Debit & Instant", "Klarna Pay Now"],
    keyTechnicalChallenge: "EPS online bank transfers require real-time redirect callback confirmation. Webhooks must verify EPS transaction tickets before granting access.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (EPS Alerts)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets" },
      { slug: "chargebee-to-slack", name: "Chargebee to Slack" },
    ],
    sampleTransformationCode: `def transform_eps_payment(payload: dict) -> dict:
    charge = payload.get("data", {}).get("object", {})
    return {
        "charge_id": charge.get("id"),
        "currency": "EUR",
        "amount_eur": charge.get("amount", 0) / 100.0,
        "is_eps": charge.get("payment_method_details", {}).get("type") == "eps",
        "paid": charge.get("status") == "succeeded",
    }`,
  },
  portugal: {
    slug: "portugal",
    name: "Portugal",
    countryCode: "PT",
    flag: "🇵🇹",
    currency: "EUR",
    currencySymbol: "€",
    regionHub: "Lisbon (eu-south-2 proxy)",
    edgeLatencyMs: 4.1,
    complianceTitle: "CNPD & SAF-T (PT) Invoicing Directive",
    complianceSummary:
      "Automated MB WAY instant phone-number payment callbacks, Multibanco ATM/homebanking reference generation, and Portuguese SAF-T tax extraction.",
    localRails: ["MB WAY instant phone payments", "Multibanco reference billing", "SEPA Credit Transfers"],
    keyTechnicalChallenge: "Multibanco references have a 3-to-7 day payment window at domestic ATMs. Webhook listeners must handle long-lived pending states gracefully.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (MB WAY Alerts)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL (SAF-T)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets" },
      { slug: "hubspot-to-postgres", name: "HubSpot to PostgreSQL" },
    ],
    sampleTransformationCode: `def transform_multibanco_payment(payload: dict) -> dict:
    charge = payload.get("data", {}).get("object", {})
    return {
        "charge_id": charge.get("id"),
        "currency": "EUR",
        "amount_eur": charge.get("amount", 0) / 100.0,
        "is_mbway": charge.get("payment_method_details", {}).get("type") == "mb_way",
        "paid": charge.get("status") == "succeeded",
    }`,
  },
  norway: {
    slug: "norway",
    name: "Norway",
    countryCode: "NO",
    flag: "🇳🇴",
    currency: "NOK",
    currencySymbol: "kr",
    regionHub: "Oslo (eu-north-1 proxy)",
    edgeLatencyMs: 3.6,
    complianceTitle: "Datatilsynet & Norwegian Accounting Standards",
    complianceSummary:
      "Non-EU EEA data protection routing with automated Vipps MobilePay phone authorization hooks and 25% Norwegian MVA tax calculations.",
    localRails: ["Vipps MobilePay (dominant Norwegian mobile app)", "BankAxept domestic debit cards", "AvtaleGiro direct debit"],
    keyTechnicalChallenge: "Vipps MobilePay accounts for over 85% of Norwegian mobile checkouts. Inbound webhooks must support sub-second token settlement to prevent checkout drops.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (Vipps Alerts)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL (25% MVA)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets (NOK Ledger)" },
      { slug: "clerk-to-supabase", name: "Clerk to Supabase" },
    ],
    sampleTransformationCode: `def transform_norway_order(payload: dict) -> dict:
    obj = payload.get("data", {}).get("object", {})
    total_ore = obj.get("total", 0)
    net_ore = round(total_ore / 1.25)
    return {
        "order_id": obj.get("id"),
        "currency": "NOK",
        "total_nok": total_ore / 100.0,
        "mva_25_nok": (total_ore - net_ore) / 100.0,
        "is_vipps": obj.get("payment_method_details", {}).get("type") == "vipps",
        "paid": obj.get("status") == "succeeded",
    }`,
  },
  denmark: {
    slug: "denmark",
    name: "Denmark",
    countryCode: "DK",
    flag: "🇩🇰",
    currency: "DKK",
    currencySymbol: "kr",
    regionHub: "Copenhagen (eu-north-1 proxy)",
    edgeLatencyMs: 3.7,
    complianceTitle: "Datatilsynet Denmark & Danish Bookkeeping Act",
    complianceSummary:
      "Nordic ingress proxy with automated MobilePay wallet notifications, Dankort co-badged card routing, and 25% Danish Moms tax splitting.",
    localRails: ["MobilePay online checkout", "Dankort domestic debit cards", "Betalingsservice direct debit"],
    keyTechnicalChallenge: "Dankort is co-branded with Visa across Danish banks. Webhooks must identify domestic Dankort transactions for reduced interchange fees.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (MobilePay Alerts)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL (DKK Ledger)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets" },
      { slug: "paddle-to-slack", name: "Paddle to Slack" },
    ],
    sampleTransformationCode: `def transform_denmark_order(payload: dict) -> dict:
    obj = payload.get("data", {}).get("object", {})
    total_ore = obj.get("total", 0)
    net_ore = round(total_ore / 1.25)
    return {
        "order_id": obj.get("id"),
        "currency": "DKK",
        "total_dkk": total_ore / 100.0,
        "moms_25_dkk": (total_ore - net_ore) / 100.0,
        "is_mobilepay": obj.get("payment_method_details", {}).get("type") == "mobilepay",
        "paid": obj.get("status") == "succeeded",
    }`,
  },
  finland: {
    slug: "finland",
    name: "Finland",
    countryCode: "FI",
    flag: "🇫🇮",
    currency: "EUR",
    currencySymbol: "€",
    regionHub: "Helsinki (eu-north-1)",
    edgeLatencyMs: 3.9,
    complianceTitle: "Tietosuojavaltuutettu & Finnish Bank Standard",
    complianceSummary:
      "Nordic euro gateway with automated Verkkopankki bank transfer verification across Nordea, OP, and Danske Bank, plus 25.5% Finnish ALV tax calculations.",
    localRails: ["Verkkopankki Finnish bank direct transfers", "MobilePay online payments", "SEPA Credit Transfers"],
    keyTechnicalChallenge: "Finns predominantly pay using online bank direct transfers (Verkkopankki). Webhooks must handle bank-specific transaction authentication tokens.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (Verkkopankki)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets" },
      { slug: "hubspot-to-postgres", name: "HubSpot to PostgreSQL" },
    ],
    sampleTransformationCode: `def transform_finland_payment(payload: dict) -> dict:
    charge = payload.get("data", {}).get("object", {})
    return {
        "charge_id": charge.get("id"),
        "currency": "EUR",
        "amount_eur": charge.get("amount", 0) / 100.0,
        "is_bank": charge.get("payment_method_details", {}).get("type") == "customer_balance",
        "paid": charge.get("status") == "succeeded",
    }`,
  },
  chile: {
    slug: "chile",
    name: "Chile",
    countryCode: "CL",
    flag: "🇨🇱",
    currency: "CLP",
    currencySymbol: "$",
    regionHub: "Santiago (sa-east-1 proxy)",
    edgeLatencyMs: 8.9,
    complianceTitle: "Law 19.628 & CLP Zero-Decimal Normalizer",
    complianceSummary:
      "Latin American Pacific gateway with zero-decimal Chilean Peso (CLP) mathematical normalization and Transbank Webpay Plus debit/credit clearance hooks.",
    localRails: ["Webpay Plus (Transbank national clearing)", "Khipu bank transfer webhooks", "Redcompra domestic debit"],
    keyTechnicalChallenge: "Chilean Peso (CLP) is a zero-decimal currency (e.g. 50,000 CLP). Webhook processors dividing amounts by 100 corrupt Chilean accounting balances by 100x.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (CLP Fixed)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets (CLP Accounting)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL" },
      { slug: "chargebee-to-slack", name: "Chargebee to Slack" },
    ],
    sampleTransformationCode: `def transform_chile_payment(payload: dict) -> dict:
    charge = payload.get("data", {}).get("object", {})
    return {
        "charge_id": charge.get("id"),
        "currency": "CLP",
        "amount_clp": charge.get("amount", 0), # No division for CLP
        "is_webpay": charge.get("payment_method_details", {}).get("type") == "webpay",
        "paid": charge.get("status") == "succeeded",
    }`,
  },
  colombia: {
    slug: "colombia",
    name: "Colombia",
    countryCode: "CO",
    flag: "🇨🇴",
    currency: "COP",
    currencySymbol: "$",
    regionHub: "Bogotá (sa-east-1 proxy)",
    edgeLatencyMs: 9.1,
    complianceTitle: "SIC Habeas Data Law 1581 & PSE Gateway",
    complianceSummary:
      "Automated PSE (Pagos Seguros en Línea) real-time bank debits, Nequi and Daviplata mobile wallet hooks, and Colombian tax withholding calculations.",
    localRails: ["PSE (Pagos Seguros en Línea - #1 in Colombia)", "Nequi & Daviplata mobile wallets", "Efecty cash voucher network"],
    keyTechnicalChallenge: "PSE requires customer redirection to bank authorization portals. Webhook listeners must handle bank confirmation callbacks without premature checkout abandonment.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (PSE Alerts)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL (COP Ledger)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets" },
      { slug: "hubspot-to-postgres", name: "HubSpot to PostgreSQL" },
    ],
    sampleTransformationCode: `def transform_colombia_payment(payload: dict) -> dict:
    charge = payload.get("data", {}).get("object", {})
    return {
        "charge_id": charge.get("id"),
        "currency": "COP",
        "amount_cop": charge.get("amount", 0) / 100.0,
        "is_pse": charge.get("payment_method_details", {}).get("type") == "pse",
        "paid": charge.get("status") == "succeeded",
    }`,
  },
  argentina: {
    slug: "argentina",
    name: "Argentina",
    countryCode: "AR",
    flag: "🇦🇷",
    currency: "ARS",
    currencySymbol: "$",
    regionHub: "Buenos Aires (sa-east-1 proxy)",
    edgeLatencyMs: 9.8,
    complianceTitle: "AAIP Data Privacy & AFIP RG 4290 Invoicing",
    complianceSummary:
      "Automated Mercado Pago instant payment webhook listeners, Transferencias 3.0 interoperable QR resolution, and AFIP fiscal invoice data mapping.",
    localRails: ["Mercado Pago checkout hooks", "Transferencias 3.0 interoperable QR", "Pago Fácil & RapiPago cash vouchers"],
    keyTechnicalChallenge: "Rapid currency rate fluctuations in ARS require real-time webhook timestamp recording to ensure ledger entries reconcile against official BCRA foreign exchange rates.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (Mercado Pago)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL (ARS Ledger)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets" },
      { slug: "hubspot-to-postgres", name: "HubSpot to PostgreSQL" },
    ],
    sampleTransformationCode: `def transform_argentina_payment(payload: dict) -> dict:
    charge = payload.get("data", {}).get("object", {})
    return {
        "charge_id": charge.get("id"),
        "currency": "ARS",
        "amount_ars": charge.get("amount", 0) / 100.0,
        "is_mp": "mercadopago" in charge.get("payment_method", ""),
        "paid": charge.get("status") == "succeeded",
    }`,
  },
  peru: {
    slug: "peru",
    name: "Peru",
    countryCode: "PE",
    flag: "🇵🇪",
    currency: "PEN",
    currencySymbol: "S/.",
    regionHub: "Lima (sa-east-1 proxy)",
    edgeLatencyMs: 9.3,
    complianceTitle: "LPDP (Ley de Protección de Datos) & SUNAT",
    complianceSummary:
      "Andean edge ingress with automated Yape and Plin peer-to-merchant mobile payment processing and PagoEfectivo cash voucher lifecycle hooks.",
    localRails: ["Yape (dominant mobile payment app in Peru)", "Plin interoperable transfers", "PagoEfectivo cash vouchers & QR"],
    keyTechnicalChallenge: "Yape and Plin process millions of daily micro-transactions via phone number or QR code. Inbound webhooks must support extreme concurrent bursts without message loss.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (Yape Alerts)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL (PEN Ledger)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets" },
      { slug: "chargebee-to-slack", name: "Chargebee to Slack" },
    ],
    sampleTransformationCode: `def transform_peru_payment(payload: dict) -> dict:
    charge = payload.get("data", {}).get("object", {})
    return {
        "charge_id": charge.get("id"),
        "currency": "PEN",
        "amount_pen": charge.get("amount", 0) / 100.0,
        "is_pagoefectivo": charge.get("payment_method_details", {}).get("type") == "pagoefectivo",
        "paid": charge.get("status") == "succeeded",
    }`,
  },
  "south-africa": {
    slug: "south-africa",
    name: "South Africa",
    countryCode: "ZA",
    flag: "🇿🇦",
    currency: "ZAR",
    currencySymbol: "R",
    regionHub: "Cape Town (af-south-1)",
    edgeLatencyMs: 4.5,
    complianceTitle: "POPIA (Protection of Personal Information Act) & SARS",
    complianceSummary:
      "African continental ingress node with automated Ozow Instant EFT payment hooks, SnapScan mobile payments, and 15% South African VAT ledger extraction.",
    localRails: ["Ozow Instant EFT (bank-to-bank)", "SnapScan & Zapper mobile QR codes", "Capitec Pay & domestic debit"],
    keyTechnicalChallenge: "Instant EFT bank transfers require direct authorization via local South African banks. Webhooks must capture immediate confirmation callbacks to release digital goods.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (EFT Alerts)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL (15% VAT)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets" },
      { slug: "hubspot-to-postgres", name: "HubSpot to PostgreSQL" },
    ],
    sampleTransformationCode: `def transform_sa_order(payload: dict) -> dict:
    obj = payload.get("data", {}).get("object", {})
    total_cents = obj.get("total", 0)
    net_cents = round(total_cents / 1.15)
    return {
        "order_id": obj.get("id"),
        "currency": "ZAR",
        "total_zar": total_cents / 100.0,
        "vat_15_zar": (total_cents - net_cents) / 100.0,
        "is_eft": obj.get("payment_method_details", {}).get("type") == "ozow",
        "paid": obj.get("status") == "succeeded",
    }`,
  },
  uae: {
    slug: "uae",
    name: "United Arab Emirates",
    countryCode: "AE",
    flag: "🇦🇪",
    currency: "AED",
    currencySymbol: "AED",
    regionHub: "Dubai (me-central-1)",
    edgeLatencyMs: 3.1,
    complianceTitle: "UAE Federal Decree-Law No. 45/2021 (PDPL) & FTA",
    complianceSummary:
      "Middle Eastern sovereign edge node in Dubai with automated Jaywan domestic card scheme integration, Apple Pay/Careem Pay hooks, and 5% UAE VAT calculations.",
    localRails: ["Jaywan domestic payment scheme", "Apple Pay & Careem Pay mobile wallets", "UAE Central Bank IPP real-time payments"],
    keyTechnicalChallenge: "UAE Federal Decree-Law No. 45 requires strict onshore processing of personal data for regulated entities. Edge nodes in Dubai ensure sub-4ms response without cross-border hops.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (AED Alerts)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL (5% VAT)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets" },
      { slug: "paddle-to-slack", name: "Paddle to Slack" },
    ],
    sampleTransformationCode: `def transform_uae_invoice(payload: dict) -> dict:
    obj = payload.get("data", {}).get("object", {})
    total_fils = obj.get("total", 0)
    net_fils = round(total_fils / 1.05)
    return {
        "invoice_id": obj.get("id"),
        "currency": "AED",
        "total_aed": total_fils / 100.0,
        "vat_5_aed": (total_fils - net_fils) / 100.0,
        "country": "AE",
        "paid": obj.get("status") == "paid",
    }`,
  },
  "saudi-arabia": {
    slug: "saudi-arabia",
    name: "Saudi Arabia",
    countryCode: "SA",
    flag: "🇸🇦",
    currency: "SAR",
    currencySymbol: "SAR",
    regionHub: "Riyadh (me-central-1 proxy)",
    edgeLatencyMs: 3.4,
    complianceTitle: "SDAIA Data Privacy & ZATCA Fatoora Phase 2",
    complianceSummary:
      "Riyadh edge gateway with mandatory Mada domestic card network verification, STC Pay digital wallet callbacks, and ZATCA Phase 2 cryptographic e-invoicing.",
    localRails: ["Mada (national debit card network)", "STC Pay & Urpay digital wallets", "Sadad government & utility billing"],
    keyTechnicalChallenge: "Saudi ZATCA Phase 2 requires cryptographic invoice hashing (SHA-256) and QR code generation for every B2B and B2C transaction. Inbound webhooks must parse ZATCA clearing responses.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (Mada Alerts)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL (15% VAT)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets" },
      { slug: "hubspot-to-postgres", name: "HubSpot to PostgreSQL" },
    ],
    sampleTransformationCode: `def transform_saudi_order(payload: dict) -> dict:
    obj = payload.get("data", {}).get("object", {})
    total_halalas = obj.get("total", 0)
    net_halalas = round(total_halalas / 1.15)
    return {
        "order_id": obj.get("id"),
        "currency": "SAR",
        "total_sar": total_halalas / 100.0,
        "vat_15_sar": (total_halalas - net_halalas) / 100.0,
        "is_mada": obj.get("payment_method_details", {}).get("card", {}).get("brand") == "mada",
        "paid": obj.get("status") == "paid",
    }`,
  },
  indonesia: {
    slug: "indonesia",
    name: "Indonesia",
    countryCode: "ID",
    flag: "🇮🇩",
    currency: "IDR",
    currencySymbol: "Rp",
    regionHub: "Jakarta (ap-southeast-3)",
    edgeLatencyMs: 3.8,
    complianceTitle: "PDP Law (Personal Data Protection) & Bank Indonesia",
    complianceSummary:
      "Zero-decimal Indonesian Rupiah (IDR) mathematical normalization, QRIS unified QR code payment ingestion, and GoPay/OVO mobile wallet webhooks.",
    localRails: ["QRIS (Quick Response Code Indonesia Standard)", "GoPay, OVO, DANA mobile wallets", "Virtual Account (BCA, Mandiri, BRI)"],
    keyTechnicalChallenge: "Indonesian Rupiah (IDR) is a zero-decimal currency (e.g. Rp 150,000). Dividing amounts by 100 corrupts Indonesian accounting records by 100x.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (QRIS Alerts)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets (IDR Ledger)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL" },
      { slug: "chargebee-to-slack", name: "Chargebee to Slack" },
    ],
    sampleTransformationCode: `def transform_indonesia_payment(payload: dict) -> dict:
    charge = payload.get("data", {}).get("object", {})
    return {
        "charge_id": charge.get("id"),
        "currency": "IDR",
        "amount_idr": charge.get("amount", 0), # No division for IDR
        "is_qris": charge.get("payment_method_details", {}).get("type") == "qris",
        "paid": charge.get("status") == "succeeded",
    }`,
  },
  malaysia: {
    slug: "malaysia",
    name: "Malaysia",
    countryCode: "MY",
    flag: "🇲🇾",
    currency: "MYR",
    currencySymbol: "RM",
    regionHub: "Kuala Lumpur (ap-southeast-1 proxy)",
    edgeLatencyMs: 4.2,
    complianceTitle: "PDPA 2010 & LHDN Mandatory e-Invoicing",
    complianceSummary:
      "Southeast Asian edge node with automated DuitNow QR and AutoDebit bank callbacks, FPX internet banking, and Malaysian LHDN e-invoicing data extraction.",
    localRails: ["DuitNow QR & DuitNow AutoDebit", "FPX (Financial Process Exchange bank direct)", "Touch 'n Go eWallet"],
    keyTechnicalChallenge: "FPX real-time bank debits require redirect callback reconciliation. Webhooks must match seller order tokens against Bank Negara Malaysia FPX confirmation messages.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (DuitNow Alerts)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL (MYR Ledger)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets" },
      { slug: "hubspot-to-postgres", name: "HubSpot to PostgreSQL" },
    ],
    sampleTransformationCode: `def transform_malaysia_payment(payload: dict) -> dict:
    charge = payload.get("data", {}).get("object", {})
    details = charge.get("payment_method_details", {})
    return {
        "charge_id": charge.get("id"),
        "currency": "MYR",
        "amount_myr": charge.get("amount", 0) / 100.0,
        "is_fpx": details.get("type") == "fpx",
        "fpx_bank": details.get("fpx", {}).get("bank"),
        "paid": charge.get("status") == "succeeded",
    }`,
  },
  philippines: {
    slug: "philippines",
    name: "Philippines",
    countryCode: "PH",
    flag: "🇵🇭",
    currency: "PHP",
    currencySymbol: "₱",
    regionHub: "Manila (ap-southeast-1 proxy)",
    edgeLatencyMs: 4.6,
    complianceTitle: "Data Privacy Act 2012 & NPC Framework",
    complianceSummary:
      "Automated GCash and Maya mobile super-app payment webhooks, InstaPay/PESONet bank settlement, and Philippine NPC privacy compliance.",
    localRails: ["GCash mobile super-app", "Maya (PayMaya) wallet & QR", "InstaPay real-time bank transfers"],
    keyTechnicalChallenge: "GCash powers over 80M users in the Philippines. Webhooks require immediate response to handle user wallet redirect timeouts and prevent drop-offs.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (GCash Alerts)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL (PHP Ledger)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets" },
      { slug: "hubspot-to-postgres", name: "HubSpot to PostgreSQL" },
    ],
    sampleTransformationCode: `def transform_ph_payment(payload: dict) -> dict:
    charge = payload.get("data", {}).get("object", {})
    return {
        "charge_id": charge.get("id"),
        "currency": "PHP",
        "amount_php": charge.get("amount", 0) / 100.0,
        "is_gcash": charge.get("payment_method_details", {}).get("type") == "gcash",
        "paid": charge.get("status") == "succeeded",
    }`,
  },
  thailand: {
    slug: "thailand",
    name: "Thailand",
    countryCode: "TH",
    flag: "🇹🇭",
    currency: "THB",
    currencySymbol: "฿",
    regionHub: "Bangkok (ap-southeast-1 proxy)",
    edgeLatencyMs: 4.4,
    complianceTitle: "PDPA (Personal Data Protection Act) B.E. 2562",
    complianceSummary:
      "Bangkok edge routing with automated PromptPay QR dynamic status ingestion, TrueMoney wallet callbacks, and 7% Thai VAT extraction.",
    localRails: ["PromptPay national instant QR", "TrueMoney Wallet", "Rabbit LINE Pay mobile checkouts"],
    keyTechnicalChallenge: "PromptPay QR codes settle asynchronously via Bank of Thailand national switch. Inbound webhooks must support parallel bank payment confirmations.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (PromptPay Alerts)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL (7% VAT)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets" },
      { slug: "clerk-to-supabase", name: "Clerk to Supabase (PDPA)" },
    ],
    sampleTransformationCode: `def transform_thailand_order(payload: dict) -> dict:
    obj = payload.get("data", {}).get("object", {})
    total_satang = obj.get("total", 0)
    net_satang = round(total_satang / 1.07)
    return {
        "order_id": obj.get("id"),
        "currency": "THB",
        "total_thb": total_satang / 100.0,
        "vat_7_thb": (total_satang - net_satang) / 100.0,
        "is_promptpay": obj.get("payment_method_details", {}).get("type") == "promptpay",
        "paid": obj.get("status") == "succeeded",
    }`,
  },
  vietnam: {
    slug: "vietnam",
    name: "Vietnam",
    countryCode: "VN",
    flag: "🇻🇳",
    currency: "VND",
    currencySymbol: "₫",
    regionHub: "Ho Chi Minh City (ap-southeast-1 proxy)",
    edgeLatencyMs: 4.8,
    complianceTitle: "Decree 13/2023/ND-CP Personal Data Protection",
    complianceSummary:
      "Zero-decimal Vietnamese Dong (VND) mathematical normalization, MoMo and ZaloPay super-app webhooks, and VietQR payment matching.",
    localRails: ["MoMo digital wallet", "ZaloPay instant mobile transfers", "VietQR & VNPay payment gateways"],
    keyTechnicalChallenge: "Vietnamese Dong (VND) is a zero-decimal currency (e.g. 250,000 VND). Dividing amounts by 100 corrupts Vietnamese financial records by 100x.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (VND Fixed)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets (VND Accounting)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL" },
      { slug: "chargebee-to-slack", name: "Chargebee to Slack" },
    ],
    sampleTransformationCode: `def transform_vietnam_payment(payload: dict) -> dict:
    charge = payload.get("data", {}).get("object", {})
    return {
        "charge_id": charge.get("id"),
        "currency": "VND",
        "amount_vnd": charge.get("amount", 0),
        "is_momo": charge.get("payment_method_details", {}).get("type") == "momo",
        "paid": charge.get("status") == "succeeded",
    }`,
  },
  taiwan: {
    slug: "taiwan",
    name: "Taiwan",
    countryCode: "TW",
    flag: "🇹🇼",
    currency: "TWD",
    currencySymbol: "NT$",
    regionHub: "Taipei (ap-east-1 proxy)",
    edgeLatencyMs: 3.5,
    complianceTitle: "Taiwan PDPA & Uniform Invoice (GUI)",
    complianceSummary:
      "Taipei edge node with automated JKOPAY and LINE Pay Taiwan webhooks, Taiwan Pay QR codes, and Ministry of Finance e-GUI tax invoice parsing.",
    localRails: ["JKOPAY mobile payments", "LINE Pay Taiwan", "Taiwan Pay interoperable QR"],
    keyTechnicalChallenge: "Taiwan requires Government Uniform Invoices (GUI) with 8-digit alphanumeric lottery numbers. Webhook processors must capture GUI numbers upon payment authorization.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (TWD Alerts)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL (GUI Invoicing)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets" },
      { slug: "hubspot-to-postgres", name: "HubSpot to PostgreSQL" },
    ],
    sampleTransformationCode: `def transform_taiwan_payment(payload: dict) -> dict:
    charge = payload.get("data", {}).get("object", {})
    meta = charge.get("metadata", {})
    return {
        "charge_id": charge.get("id"),
        "currency": "TWD",
        "amount_twd": charge.get("amount", 0) / 100.0,
        "gui_number": meta.get("gui_number"),
        "is_linepay": charge.get("payment_method_details", {}).get("type") == "linepay",
        "paid": charge.get("status") == "succeeded",
    }`,
  },
  "hong-kong": {
    slug: "hong-kong",
    name: "Hong Kong",
    countryCode: "HK",
    flag: "🇭🇰",
    currency: "HKD",
    currencySymbol: "HK$",
    regionHub: "Hong Kong (ap-east-1)",
    edgeLatencyMs: 2.8,
    complianceTitle: "PCPD (Personal Data Privacy Ordinance) & HKMA",
    complianceSummary:
      "Sub-3ms Asian financial gateway with automated Faster Payment System (FPS) clearing, Octopus card online webhooks, and multi-currency HKD/USD ledgers.",
    localRails: ["FPS (Faster Payment System direct bank)", "Octopus card online payments", "AlipayHK & WeChat Pay HK"],
    keyTechnicalChallenge: "FPS payments clear in real time across all Hong Kong licensed banks. Inbound webhooks must support dual-currency settlement (HKD/USD) with instant client notifications.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (FPS Alerts)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL (HKD Ledger)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets" },
      { slug: "paddle-to-slack", name: "Paddle to Slack" },
    ],
    sampleTransformationCode: `def transform_hk_payment(payload: dict) -> dict:
    charge = payload.get("data", {}).get("object", {})
    return {
        "charge_id": charge.get("id"),
        "currency": "HKD",
        "amount_hkd": charge.get("amount", 0) / 100.0,
        "is_fps": charge.get("payment_method_details", {}).get("type") == "fps",
        "paid": charge.get("status") == "succeeded",
    }`,
  },
  turkey: {
    slug: "turkey",
    name: "Turkey",
    countryCode: "TR",
    flag: "🇹🇷",
    currency: "TRY",
    currencySymbol: "₺",
    regionHub: "Istanbul (eu-central-1 proxy)",
    edgeLatencyMs: 4.9,
    complianceTitle: "KVKK (Personal Data Protection Law No. 6698)",
    complianceSummary:
      "Turkish bridge with automated Troy domestic card scheme clearing, Papara digital wallet callbacks, and FAST interbank instant transfers.",
    localRails: ["Troy domestic payment cards", "Papara & Tosla digital wallets", "FAST instant interbank transfers"],
    keyTechnicalChallenge: "Troy is Turkey's mandatory national card payment system. Inbound webhooks must parse Troy-specific issuer authorization codes for domestic tax auditing.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (Troy Alerts)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL (TRY Ledger)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets" },
      { slug: "hubspot-to-postgres", name: "HubSpot to PostgreSQL" },
    ],
    sampleTransformationCode: `def transform_turkey_payment(payload: dict) -> dict:
    charge = payload.get("data", {}).get("object", {})
    card = charge.get("payment_method_details", {}).get("card", {})
    return {
        "charge_id": charge.get("id"),
        "currency": "TRY",
        "amount_try": charge.get("amount", 0) / 100.0,
        "is_troy": card.get("brand") == "troy",
        "paid": charge.get("status") == "succeeded",
    }`,
  },
  israel: {
    slug: "israel",
    name: "Israel",
    countryCode: "IL",
    flag: "🇮🇱",
    currency: "ILS",
    currencySymbol: "₪",
    regionHub: "Tel Aviv (il-central-1)",
    edgeLatencyMs: 3.1,
    complianceTitle: "PPA Privacy Protection & Amendment 13",
    complianceSummary:
      "Tel Aviv edge node with automated Bit and PayBox mobile payment hooks, Masav automated bank clearing, and Israeli 17% VAT ledger accounting.",
    localRails: ["Bit (Bank Hapoalim mobile wallet)", "PayBox instant peer-to-merchant", "Masav direct interbank debit"],
    keyTechnicalChallenge: "Bit and PayBox process millions of Israeli consumer checkouts via SMS or app callback. Webhooks must capture immediate confirmation tokens to avoid double-charging.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (Bit Alerts)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL (17% VAT)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets" },
      { slug: "clerk-to-supabase", name: "Clerk to Supabase (PPA)" },
    ],
    sampleTransformationCode: `def transform_israel_payment(payload: dict) -> dict:
    charge = payload.get("data", {}).get("object", {})
    return {
        "charge_id": charge.get("id"),
        "currency": "ILS",
        "amount_ils": charge.get("amount", 0) / 100.0,
        "is_bit": charge.get("payment_method_details", {}).get("type") == "bit",
        "paid": charge.get("status") == "succeeded",
    }`,
  },
  egypt: {
    slug: "egypt",
    name: "Egypt",
    countryCode: "EG",
    flag: "🇪🇬",
    currency: "EGP",
    currencySymbol: "E£",
    regionHub: "Cairo (me-central-1 proxy)",
    edgeLatencyMs: 5.2,
    complianceTitle: "Data Protection Law 151/2020 & CBE Regulations",
    complianceSummary:
      "North African gateway with automated Fawry cash voucher clearing, Vodafone Cash mobile wallet webhooks, and Central Bank of Egypt InstaPay processing.",
    localRails: ["Fawry retail cash payment network", "Vodafone Cash & Orange Money", "InstaPay national IPN switch"],
    keyTechnicalChallenge: "Fawry cash vouchers require customer payment at retail kiosks within 48 hours. Inbound webhooks must support asynchronous status reconciliation upon kiosk deposit.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (Fawry Alerts)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL (EGP Ledger)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets" },
      { slug: "hubspot-to-postgres", name: "HubSpot to PostgreSQL" },
    ],
    sampleTransformationCode: `def transform_egypt_payment(payload: dict) -> dict:
    charge = payload.get("data", {}).get("object", {})
    details = charge.get("payment_method_details", {})
    return {
        "charge_id": charge.get("id"),
        "currency": "EGP",
        "amount_egp": charge.get("amount", 0) / 100.0,
        "is_fawry": details.get("type") == "fawry",
        "fawry_code": details.get("fawry", {}).get("reference_number"),
        "paid": charge.get("status") == "succeeded",
    }`,
  },
  nigeria: {
    slug: "nigeria",
    name: "Nigeria",
    countryCode: "NG",
    flag: "🇳🇬",
    currency: "NGN",
    currencySymbol: "₦",
    regionHub: "Lagos (af-south-1 proxy)",
    edgeLatencyMs: 6.8,
    complianceTitle: "NDPR (Nigeria Data Protection Regulation) & CBN",
    complianceSummary:
      "West African fintech capital proxy with automated NIBSS Instant Payment (NIP) reconciliation, Paystack/Flutterwave webhooks, and OPay/Moniepoint virtual accounts.",
    localRails: ["NIP (NIBSS Instant Payments bank direct)", "Paystack & Flutterwave webhooks", "OPay & Moniepoint virtual accounts"],
    keyTechnicalChallenge: "Virtual account bank transfers generate parallel bank status callbacks. Inbound webhooks must deduplicate bank session IDs to avoid double-crediting customer balances.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (NGN Alerts)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL (NGN Ledger)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets" },
      { slug: "hubspot-to-postgres", name: "HubSpot to PostgreSQL" },
    ],
    sampleTransformationCode: `def transform_nigeria_payment(payload: dict) -> dict:
    charge = payload.get("data", {}).get("object", {})
    return {
        "charge_id": charge.get("id"),
        "currency": "NGN",
        "amount_ngn": charge.get("amount", 0) / 100.0,
        "is_virtual_account": "bank_transfer" in charge.get("channel", ""),
        "paid": charge.get("status") == "success",
    }`,
  },
  kenya: {
    slug: "kenya",
    name: "Kenya",
    countryCode: "KE",
    flag: "🇰🇪",
    currency: "KES",
    currencySymbol: "KSh",
    regionHub: "Nairobi (af-south-1 proxy)",
    edgeLatencyMs: 6.4,
    complianceTitle: "Data Protection Act 2019 (ODPC) & Safaricom API",
    complianceSummary:
      "East African mobile money leader with automated M-Pesa STK Push authorization callbacks, C2B validation hooks, and 16% Kenyan VAT calculations.",
    localRails: ["M-Pesa STK Push (Lipa na M-Pesa)", "M-Pesa C2B / B2C payment webhooks", "Pesalink interbank clearing"],
    keyTechnicalChallenge: "M-Pesa STK Push triggers immediate USSD prompt on customer phones. Inbound callbacks must process M-Pesa Receipt Numbers and phone hashes within 2 seconds.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (M-Pesa Alerts)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL (16% VAT)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets" },
      { slug: "chargebee-to-slack", name: "Chargebee to Slack" },
    ],
    sampleTransformationCode: `def transform_mpesa_payment(payload: dict) -> dict:
    body = payload.get("Body", {}).get("stkCallback", {})
    items = {item["Name"]: item.get("Value") for item in body.get("CallbackMetadata", {}).get("Item", [])}
    return {
        "checkout_request_id": body.get("CheckoutRequestID"),
        "mpesa_receipt": items.get("MpesaReceiptNumber"),
        "amount_kes": float(items.get("Amount", 0.0)),
        "phone": items.get("PhoneNumber"),
        "paid": body.get("ResultCode") == 0,
    }`,
  },
  greece: {
    slug: "greece",
    name: "Greece",
    countryCode: "GR",
    flag: "🇬🇷",
    currency: "EUR",
    currencySymbol: "€",
    regionHub: "Athens (eu-south-1 proxy)",
    edgeLatencyMs: 4.2,
    complianceTitle: "HDPA & IAPR myDATA Real-Time E-Invoicing",
    complianceSummary:
      "Mediterranean gateway with automated IRIS online payments interbank transfer validation, Viva Wallet webhooks, and Greek 24% VAT calculation.",
    localRails: ["IRIS online payments (national interbank switch)", "Viva Wallet payments", "SEPA Direct Debit"],
    keyTechnicalChallenge: "Greece mandates electronic invoice reporting to the Independent Authority for Public Revenue (myDATA). Webhooks must capture MARK invoice clearance identifiers upon payment.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (IRIS Alerts)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL (24% VAT)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets" },
      { slug: "hubspot-to-postgres", name: "HubSpot to PostgreSQL" },
    ],
    sampleTransformationCode: `def transform_greece_order(payload: dict) -> dict:
    charge = payload.get("data", {}).get("object", {})
    return {
        "charge_id": charge.get("id"),
        "currency": "EUR",
        "amount_eur": charge.get("amount", 0) / 100.0,
        "is_iris": charge.get("payment_method_details", {}).get("type") == "iris",
        "country": "GR",
        "paid": charge.get("status") == "succeeded",
    }`,
  },
  "czech-republic": {
    slug: "czech-republic",
    name: "Czech Republic",
    countryCode: "CZ",
    flag: "🇨🇿",
    currency: "CZK",
    currencySymbol: "Kč",
    regionHub: "Prague (eu-central-1 proxy)",
    edgeLatencyMs: 3.6,
    complianceTitle: "ÚOOÚ Data Protection & Czech Accounting Act",
    complianceSummary:
      "Central European node with automated Platba 24 direct bank transfer webhooks, QR Platba barcode clearing, and 21% Czech DPH tax calculations.",
    localRails: ["Platba 24 bank direct transfers", "QR Platba banking QR codes", "GoPay Czech payment gateway"],
    keyTechnicalChallenge: "Czech bank transfers rely on Variable Symbols (Variabilní symbol) to reconcile customer orders. Webhook handlers must extract variable symbol tokens from inbound payloads.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (CZK Alerts)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL (21% DPH)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets" },
      { slug: "chargebee-to-slack", name: "Chargebee to Slack" },
    ],
    sampleTransformationCode: `def transform_czech_order(payload: dict) -> dict:
    obj = payload.get("data", {}).get("object", {})
    total_haleru = obj.get("total", 0)
    net_haleru = round(total_haleru / 1.21)
    return {
        "order_id": obj.get("id"),
        "currency": "CZK",
        "total_czk": total_haleru / 100.0,
        "dph_21_czk": (total_haleru - net_haleru) / 100.0,
        "variable_symbol": obj.get("metadata", {}).get("variable_symbol"),
        "paid": obj.get("status") == "paid",
    }`,
  },
  romania: {
    slug: "romania",
    name: "Romania",
    countryCode: "RO",
    flag: "🇷🇴",
    currency: "RON",
    currencySymbol: "lei",
    regionHub: "Bucharest (eu-central-1 proxy)",
    edgeLatencyMs: 4.5,
    complianceTitle: "ANSPDCP & Mandatory ANAF RO e-Factura",
    complianceSummary:
      "Eastern European tech corridor node with automated Netopia Payments hooks, PayU Romania integration, and mandatory ANAF RO e-Factura XML clearing.",
    localRails: ["Netopia mobilPay cards & SMS", "PayU Romania instant bank transfers", "RO e-Factura national tax system"],
    keyTechnicalChallenge: "Romania mandates real-time invoice clearance through the ANAF RO e-Factura national portal. Inbound webhooks must parse fiscal validation receipt tokens.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (RON Alerts)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL (19% TVA)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets" },
      { slug: "hubspot-to-postgres", name: "HubSpot to PostgreSQL" },
    ],
    sampleTransformationCode: `def transform_romania_order(payload: dict) -> dict:
    charge = payload.get("data", {}).get("object", {})
    return {
        "charge_id": charge.get("id"),
        "currency": "RON",
        "amount_ron": charge.get("amount", 0) / 100.0,
        "is_card": charge.get("payment_method_details", {}).get("type") == "card",
        "country": "RO",
        "paid": charge.get("status") == "succeeded",
    }`,
  },
  hungary: {
    slug: "hungary",
    name: "Hungary",
    countryCode: "HU",
    flag: "🇭🇺",
    currency: "HUF",
    currencySymbol: "Ft",
    regionHub: "Budapest (eu-central-1 proxy)",
    edgeLatencyMs: 3.9,
    complianceTitle: "NAIH Privacy & NAV Online Számla Real-Time Reporting",
    complianceSummary:
      "Central European node with automated AFR (Immediate Transfer System) bank clearance, SimplePay by OTP Bank webhooks, and NAV Online Invoice XML data extraction.",
    localRails: ["AFR (Immediate Transfer System - 5s clearance)", "SimplePay by OTP Bank", "Barion smart wallet"],
    keyTechnicalChallenge: "Hungary enforces NAV Online Számla requiring real-time XML transmission of invoices with 27% VAT (highest in the EU) upon payment receipt.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (HUF Alerts)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL (27% ÁFA)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets" },
      { slug: "chargebee-to-slack", name: "Chargebee to Slack" },
    ],
    sampleTransformationCode: `def transform_hungary_order(payload: dict) -> dict:
    charge = payload.get("data", {}).get("object", {})
    return {
        "charge_id": charge.get("id"),
        "currency": "HUF",
        "amount_huf": charge.get("amount", 0),
        "is_simplepay": "simplepay" in charge.get("payment_method", ""),
        "paid": charge.get("status") == "succeeded",
    }`,
  },
  uruguay: {
    slug: "uruguay",
    name: "Uruguay",
    countryCode: "UY",
    flag: "🇺🇾",
    currency: "UYU",
    currencySymbol: "$U",
    regionHub: "Montevideo (sa-east-1 proxy)",
    edgeLatencyMs: 9.2,
    complianceTitle: "URCDP Data Protection & DGI CFE E-Invoicing",
    complianceSummary:
      "Latin American software hub gateway with automated PagosWeb interbank transfers, Redpagos/Abitab cash voucher clearing, and DGI CFE electronic invoicing.",
    localRails: ["PagosWeb bank direct debits", "Redpagos & Abitab cash voucher networks", "DLocal cross-border clearing"],
    keyTechnicalChallenge: "Uruguay enforces DGI Comprobantes Fiscales Electrónicos (CFE) for digital billing. Webhook listeners must record CFE fiscal serial numbers upon payment completion.",
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (UYU Alerts)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL (CFE Ledger)" },
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets" },
      { slug: "hubspot-to-postgres", name: "HubSpot to PostgreSQL" },
    ],
    sampleTransformationCode: `def transform_uruguay_order(payload: dict) -> dict:
    charge = payload.get("data", {}).get("object", {})
    return {
        "charge_id": charge.get("id"),
        "currency": "UYU",
        "amount_uyu": charge.get("amount", 0) / 100.0,
        "is_card": charge.get("payment_method_details", {}).get("type") == "card",
        "paid": charge.get("status") == "succeeded",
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

