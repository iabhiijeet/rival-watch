export type TaxonomyInput = {
  startupName: string;
  industry?: string | null;
  businessDescription?: string | null;
};

type IdeaRule = { name: string; pattern: RegExp };

/** Deterministic, readable tags. Specific matches come before broad industry fallbacks. */
const ideaRules: IdeaRule[] = [
  {
    name: 'AI & Automation',
    pattern:
      /\b(artificial intelligence|machine learning|\bai\b|chatbot|computer vision|automation)\b/i,
  },
  {
    name: 'SaaS & Enterprise Tools',
    pattern:
      /\b(saas|software|enterprise|crm|erp|dashboard|workflow|productivity|analytics|b2b)\b/i,
  },
  {
    name: 'Marketplaces & Commerce',
    pattern: /\b(marketplace|e-?commerce|online platform|buy and sell|aggregator|hyperlocal)\b/i,
  },
  {
    name: 'Fintech & Lending',
    pattern: /\b(fintech|lending|loan|credit|insurance|investment|payments?|wealth|banking)\b/i,
  },
  {
    name: 'HealthTech & Diagnostics',
    pattern:
      /\b(healthtech|diagnostic|medical device|healthcare|patient|hospital|telemedicine|health app)\b/i,
  },
  {
    name: 'Pharma & Supplements',
    pattern: /\b(supplement|vitamin|pharma|medicine|ayurveda|herbal|wellness product)\b/i,
  },
  {
    name: 'Fitness & Sports',
    pattern: /\b(fitness|gym|workout|yoga|sports|athletic|exercise)\b/i,
  },
  {
    name: 'Functional Foods',
    pattern:
      /\b(protein|nutrition|healthy snack|functional food|millet|organic|vegan|plant[- ]based)\b/i,
  },
  {
    name: 'Beverages',
    pattern: /\b(beverage|drink|juice|coffee|tea|cold drink|mocktail|coffee shop)\b/i,
  },
  {
    name: 'Snacks & Ready-to-Eat',
    pattern:
      /\b(snacks?|momos?|dumplings?|pizzas?|burgers?|bakery|cakes?|desserts?|ice cream|ready[- ]to[- ]eat|frozen food|food delivery)\b/i,
  },
  {
    name: 'Skincare & Personal Care',
    pattern: /\b(skincare|skin care|beauty|cosmetic|hair care|personal care|fragrance)\b/i,
  },
  {
    name: 'Fashion & Apparel',
    pattern: /\b(fashion|apparel|clothing|garment|footwear|jewellery|jewelry|textile)\b/i,
  },
  {
    name: 'Home & Furnishing',
    pattern: /\b(furniture|furnishing|home decor|interior|mattress|home improvement|kitchen)\b/i,
  },
  {
    name: 'AgriTech & Farming',
    pattern: /\b(agritech|agriculture|farming|farmers|crop|tractor|irrigation|farm produce)\b/i,
  },
  {
    name: 'Education & EdTech',
    pattern: /\b(education|edtech|school|student|learning|course|skill|tutor|training)\b/i,
  },
  {
    name: 'Kids & Parenting',
    pattern: /\b(kids|children|baby|parenting|toy|childcare)\b/i,
  },
  {
    name: 'Travel & Mobility',
    pattern: /\b(travel|tourism|hotel|stay|mobility|transport|cab|logistics|delivery service)\b/i,
  },
  {
    name: 'Sustainability & Climate',
    pattern: /\b(sustainab|climate|carbon|recycl|waste|solar|renewable|eco[- ]friendly|plastic)\b/i,
  },
  {
    name: 'Hardware & IoT',
    pattern: /\b(device|hardware|iot|sensor|robot|machine|equipment|appliance)\b/i,
  },
  {
    name: 'Pet Care',
    pattern: /\b(pet care|pet food|dog|cat|pets)\b/i,
  },
  {
    name: 'Business Services',
    pattern:
      /\b(consulting|services|agency|marketing|human resources|recruitment|legal|accounting)\b/i,
  },
];

function industryFallback(industry: string | null | undefined) {
  const value = (industry ?? '').trim().toLowerCase();
  if (!value) return 'Other Ventures';
  if (value.includes('food') || value.includes('beverage')) return 'Food & Beverage';
  if (value.includes('beauty') || value.includes('fashion')) return 'Beauty & Fashion';
  if (value.includes('technology') || value.includes('software')) return 'Technology & Software';
  if (value.includes('medical') || value.includes('health')) return 'Health & Wellness';
  if (value.includes('manufactur')) return 'Manufacturing';
  if (value.includes('lifestyle') || value.includes('home')) return 'Lifestyle & Home';
  if (value.includes('business')) return 'Business Services';
  if (value.includes('children') || value.includes('education')) return 'Kids & Education';
  if (value.includes('agri') || value.includes('farm')) return 'AgriTech & Farming';
  if (value.includes('travel') || value.includes('transport')) return 'Travel & Mobility';
  return 'Other Ventures';
}

/** Every startup gets one to four stable tags, with a broad industry tag as the final fallback. */
export function categorizeStartup(input: TaxonomyInput): string[] {
  // The broad industry label is only a fallback; it should not trigger narrow idea tags.
  const haystack = [input.startupName, input.businessDescription]
    .filter((value): value is string => Boolean(value?.trim()))
    .join(' ');
  const matched = ideaRules.filter((rule) => rule.pattern.test(haystack)).map((rule) => rule.name);
  return [...new Set([...matched, industryFallback(input.industry)])].slice(0, 4);
}
