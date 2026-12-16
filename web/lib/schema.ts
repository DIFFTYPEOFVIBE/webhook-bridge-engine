export function generateFaqSchema(faqs: { question: string; answer: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };
}

export function generateHowToSchema(
  name: string,
  description: string,
  steps: { name: string; text: string }[]
) {
  return {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name,
    description,
    step: steps.map((step, idx) => ({
      "@type": "HowToStep",
      position: idx + 1,
      name: step.name,
      itemListElement: [
        {
          "@type": "HowToDirection",
          text: step.text,
        },
      ],
    })),
  };
}

export function generateSoftwareSchema(
  name: string,
  url: string,
  description: string,
  countryCode?: string
) {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name,
    applicationCategory: "DeveloperApplication",
    operatingSystem: "Cloud",
    url,
    description,
    offers: [
      {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
        name: "Developer Free Tier",
        description: "10,000 webhook events/month with guaranteed retry buffer",
      },
      {
        "@type": "Offer",
        price: "49.00",
        priceCurrency: "USD",
        name: "Pro Growth Tier",
        description: "500,000 webhook events/month with sub-second SLA alerts",
      },
    ],
    ...(countryCode ? { areaServed: { "@type": "Country", identifier: countryCode } } : {}),
  };
}

export function generateBreadcrumbSchema(items: { name: string; url: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

