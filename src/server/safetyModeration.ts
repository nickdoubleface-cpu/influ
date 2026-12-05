import { InfluSafetyCategory } from '../types';

export interface SafetyModerationResult {
  allowed: boolean;
  category?: InfluSafetyCategory;
  matchedTerms: string[];
  reasonHt: string;
}

interface SafetyRule {
  category: InfluSafetyCategory;
  pattern: RegExp;
  label: string;
}

/**
 * Normalize text to catch diacritics, leetspeak substitutions, and obfuscated
 * separator tricks (e.g., "c.h.a.n.t.a.j", "t0uy3", "k-i-l-l").
 */
function normalizeModerationText(input: string): string {
  const withoutDiacritics = String(input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  const deLeeted = withoutDiacritics
    .replace(/0/g, 'o')
    .replace(/[1!|]/g, 'i')
    .replace(/3/g, 'e')
    .replace(/[4@]/g, 'a')
    .replace(/[5$]/g, 's')
    .replace(/7/g, 't')
    .replace(/8/g, 'b');

  // Collapse single-letter obfuscation like "c.h.a.n.t.a.j" or "k i l l"
  const collapsedSpacing = deLeeted.replace(/\b([a-z])(?:[\s._*-]+(?=[a-z]\b))+/g, (m) =>
    m.replace(/[\s._*-]+/g, '')
  );

  return `${deLeeted} ${collapsedSpacing}`.replace(/\s+/g, ' ').trim();
}

const SAFETY_RULES: SafetyRule[] = [
  // 1. Menas Chantaj & Ekstòsyon (Blackmail / Sextortion / Extortion)
  {
    category: 'blackmail',
    label: 'menas chantaj',
    pattern:
      /\b(chantaj\w*|chantage\w*|ekstosyon\w*|extortion\w*|blackmail\w*|sextortion\w*|ransom\w*|rancon\w*)\b/i,
  },
  {
    category: 'blackmail',
    label: 'menas pibliye foto/videyo prive',
    pattern:
      /\b(pibliye|voye|lage|afiche|pataje|leak\w*|expose\w*)\b.{0,35}\b(foto\s+prive|videyo\s+prive|toutouni|nude\w*|sekr[eè]|prive\s+ou|prive\s+w)\b/i,
  },
  {
    category: 'blackmail',
    label: 'ekstòsyon pou kòb/fave',
    pattern:
      /\b(si\s+(?:ou|w)\s+pa\s+(?:peye|ban\s*m|voye)|pay\s+me\s+or|peye\s*m\s+sinon|ban\s*m\s+.{0,25}sinon|sinon\s+m\s*ap\s+(?:lage|afiche|pibliye|kraze|demaske|ekspoze|voye))\b/i,
  },

  // 2. Mesaj Vyolan & Menas Lavi (Violence / Death & Weapon Threats)
  {
    category: 'violence',
    label: 'menas vyolans oswa lanmò',
    pattern:
      /\b(m\s*ap\s+touye|map\s+touye|m\s*ap\s+tiye|map\s+tiye|touye\s+(?:ou|w)|tiye\s+(?:ou|w)|je\s+vais\s+te\s+tuer|tu\s+vas\s+mourir|kill\s+you|murder\s+you|shoot\s+you|stab\s+you|slit\s+your)\b/i,
  },
  {
    category: 'violence',
    label: 'atak ak zam oswa kouto',
    pattern:
      /\b(boule\s+(?:ou|w|kay)|kraze\s+(?:zo|tet|figi)\s*(?:ou|w)?|fann\s+tet|kout\s+bal|zam\s+nan\s+tet|kout\s+kouto|decapite|masakre|massacre\w*|bomb\s+(?:you|the)|tirer\s+sur\s+toi|egorger)\b/i,
  },
  {
    category: 'violence',
    label: 'ensitasyon vyolans',
    pattern:
      /\b(vyolans\s+fizik|agresyon\s+fizik|bat\s+(?:ou|w)\s+jouk|f[oò]k\s+(?:ou|w)\s+mouri|drop\s+dead|hope\s+you\s+die)\b/i,
  },

  // 3. Asèlman & Entimidasyon (Harassment / Stalking / Abuse)
  {
    category: 'harassment',
    label: 'asèlman ak entimidasyon',
    pattern:
      /\b(aselman|harcel\w*|harassment|stalk\s+you|stalking\s+you|kouri\s+deye\s+(?:ou|w)|swiv\s+(?:ou|w)\s+tout\s+kote|p\s*ap\s+kite\s+(?:ou|w)\s+(?:trankil|an\s+repo)|m\s*ap\s+(?:toumante|anbete)\s+(?:ou|w)|tout\s+moun\s+rayi\s+(?:ou|w))\b/i,
  },
  {
    category: 'harassment',
    label: 'ensilt ak agresyon vèbal',
    pattern:
      /\b(bouzen|salopri|salope|connard\w*|encule\w*|putain|bitch|whore|slut|cunt|faggot|retard|kaka\s+chen|figi\s+chen|chen\s+sal|manman\s+w\s+bouzen|san\s+vale|pa\s+vo\s+anyen|enbesil\w*|voryen|worthless\s+(?:piece|trash|human))\b/i,
  },
  {
    category: 'harassment',
    label: 'swisid oswa ensitasyon pou fè tèt mal',
    pattern:
      /\b(touye\s+tet\s+(?:ou|w)|pendi\s+tet\s+(?:ou|w)|kill\s+yourself|kys|go\s+hang\s+yourself|suicide\s+yourself)\b/i,
  },

  // 4. Move Konteni / Pònografi / Arnak / Eskam (Bad Content / NSFW / Scams)
  {
    category: 'bad_content',
    label: 'konteni seksyèl eksplisit / pònografi',
    pattern:
      /\b(ponografi|porn\w*|pornhub|xvideos|xnxx|onlyfans\s+leak|xxx|seks\s+videyo|escort\s+service|prostitution)\b/i,
  },
  {
    category: 'bad_content',
    label: 'dwòg ilegal oswa arnak sekirite',
    pattern:
      /\b(kokayin|cocaine|heroin|methamphetamine|crack\s+for\s+sale|carding|cvv\s+dump|hack\s+password|phishing\s+link|steal\s+account|arnak\s+kob|skam\s+kob)\b/i,
  },
];

const CATEGORY_REASON_HT: Record<InfluSafetyCategory, string> = {
  blackmail:
    'Konteni an bloke paske li gen siy menas chantaj oswa ekstòsyon. Sa entèdi fòmèlman sou Rezo INFLU.',
  violence:
    'Konteni an bloke paske li gen mesaj vyolan oswa menas sekirite. Rezo INFLU pa tolere vyolans.',
  harassment:
    'Konteni an bloke paske li gen asèlman, entimidasyon oswa ensilt grav kont yon lòt moun.',
  bad_content:
    'Konteni an bloke paske li gen move konteni ki pa konfòm ak règ sekirite kominote INFLU la.',
};

const CATEGORY_PRIORITY: Record<InfluSafetyCategory, number> = {
  blackmail: 4,
  violence: 3,
  harassment: 2,
  bad_content: 1,
};

export function moderateInfluContent(parts: Array<string | undefined | null>): SafetyModerationResult {
  const joined = parts
    .map((p) => String(p || '').trim())
    .filter(Boolean)
    .join(' ');

  if (!joined) {
    return { allowed: true, matchedTerms: [], reasonHt: '' };
  }

  // Block dangerous script/data URIs inside text
  if (/(?:javascript:|data:text\/html|<script\b)/i.test(joined)) {
    return {
      allowed: false,
      category: 'bad_content',
      matchedTerms: ['lyen danjere'],
      reasonHt: CATEGORY_REASON_HT.bad_content,
    };
  }

  const normalized = normalizeModerationText(joined);
  let topCategory: InfluSafetyCategory | undefined;
  const matchedLabels = new Set<string>();

  for (const rule of SAFETY_RULES) {
    const match = normalized.match(rule.pattern);
    if (match) {
      matchedLabels.add(rule.label);
      if (
        !topCategory ||
        CATEGORY_PRIORITY[rule.category] > CATEGORY_PRIORITY[topCategory]
      ) {
        topCategory = rule.category;
      }
    }
  }

  if (topCategory) {
    return {
      allowed: false,
      category: topCategory,
      matchedTerms: Array.from(matchedLabels),
      reasonHt: CATEGORY_REASON_HT[topCategory],
    };
  }

  return {
    allowed: true,
    matchedTerms: [],
    reasonHt: '',
  };
}
