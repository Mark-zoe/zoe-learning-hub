export type Subject = { slug: string; name: string; short: string; color: string; icon: string; description: string; priority?: boolean };

// Central catalogue: English is compulsory; the remaining 24 subjects are the
// 2026/2027 IBASS syllabus catalogue. Availability of lessons is independent.
export const SUBJECTS: Subject[] = [
  { slug: 'english', name: 'Use of English', short: 'English', color: 'teal', icon: 'book', description: 'Build confidence in comprehension, grammar and oral English.', priority: true },
  { slug: 'mathematics', name: 'Mathematics', short: 'Maths', color: 'orange', icon: 'calculator', description: 'Understand the why behind every formula and calculation.', priority: true },
  { slug: 'government', name: 'Government', short: 'Government', color: 'purple', icon: 'landmark', description: 'Explore political ideas and Nigerian government in context.', priority: true },
  { slug: 'economics', name: 'Economics', short: 'Economics', color: 'blue', icon: 'chart', description: 'Make sense of choices, markets and the Nigerian economy.', priority: true },
  { slug: 'agricultural-science', name: 'Agricultural Science', short: 'Agric', color: 'green', icon: 'leaf', description: 'Agricultural principles, production and Nigerian farming.' },
  { slug: 'arabic', name: 'Arabic', short: 'Arabic', color: 'teal', icon: 'languages', description: 'Arabic language, comprehension and structure.' },
  { slug: 'art', name: 'Art', short: 'Art', color: 'pink', icon: 'palette', description: 'Visual expression, art history and creative practice.' },
  { slug: 'biology', name: 'Biology', short: 'Biology', color: 'green', icon: 'leaf', description: 'Life, living organisms and the natural world.' },
  { slug: 'chemistry', name: 'Chemistry', short: 'Chemistry', color: 'purple', icon: 'flask', description: 'Matter, reactions and chemical principles.' },
  { slug: 'christian-religious-studies', name: 'Christian Religious Studies', short: 'CRS', color: 'orange', icon: 'book', description: 'Biblical teaching, Christian values and religious studies.' },
  { slug: 'commerce', name: 'Commerce', short: 'Commerce', color: 'blue', icon: 'briefcase', description: 'Trade, business activities and commercial practice.' },
  { slug: 'computer-studies', name: 'Computer Studies', short: 'Computing', color: 'blue', icon: 'monitor', description: 'Computing concepts, systems and digital skills.' },
  { slug: 'french', name: 'French', short: 'French', color: 'pink', icon: 'languages', description: 'French language, reading and communication.' },
  { slug: 'geography', name: 'Geography', short: 'Geography', color: 'teal', icon: 'globe', description: 'People, places and the physical environment.' },
  { slug: 'hausa', name: 'Hausa', short: 'Hausa', color: 'orange', icon: 'languages', description: 'Hausa language, literature and communication.' },
  { slug: 'history', name: 'History', short: 'History', color: 'purple', icon: 'landmark', description: 'Historical events, interpretation and Nigerian history.' },
  { slug: 'home-economics', name: 'Home Economics', short: 'Home Econ', color: 'pink', icon: 'home', description: 'Family living, nutrition and practical home management.' },
  { slug: 'igbo', name: 'Igbo', short: 'Igbo', color: 'green', icon: 'languages', description: 'Igbo language, literature and communication.' },
  { slug: 'islamic-studies', name: 'Islamic Studies', short: 'Islamic', color: 'teal', icon: 'book', description: 'Islamic teaching, history and religious studies.' },
  { slug: 'literature-in-english', name: 'Literature in English', short: 'Literature', color: 'purple', icon: 'book', description: 'Prose, poetry, drama and literary analysis.' },
  { slug: 'music', name: 'Music', short: 'Music', color: 'pink', icon: 'music', description: 'Musical concepts, theory and performance.' },
  { slug: 'physics', name: 'Physics', short: 'Physics', color: 'blue', icon: 'atom', description: 'Motion, energy, matter and the physical universe.' },
  { slug: 'physical-and-health-education', name: 'Physical and Health Education', short: 'PHE', color: 'green', icon: 'heart', description: 'Physical fitness, health and wellbeing.' },
  { slug: 'principles-of-accounts', name: 'Principles of Accounts', short: 'Accounts', color: 'orange', icon: 'calculator', description: 'Accounting principles, records and financial information.' },
  { slug: 'yoruba', name: 'Yoruba', short: 'Yoruba', color: 'green', icon: 'languages', description: 'Yoruba language, literature and communication.' },
];

export const ENGLISH = 'english';
export const TARGETS = [240, 260, 280, 300, 320] as const;
export const subjectBySlug = (slug: string) => SUBJECTS.find((s) => s.slug === slug);
export const prioritySubjects = SUBJECTS.filter((s) => s.priority);

export function normalizeSelection(input: string[]): string[] {
  const unique = Array.from(new Set(input.filter((slug) => slug !== ENGLISH && subjectBySlug(slug))));
  return [ENGLISH, ...unique];
}

export function validateSelection(input: string[]): string | null {
  if (!Array.isArray(input) || input.length !== 4) return 'Select exactly three additional subjects. Use of English is included automatically.';
  if (new Set(input).size !== input.length) return 'A subject cannot be selected more than once.';
  if (!input.includes(ENGLISH)) return 'Use of English is compulsory.';
  if (input.some((slug) => !subjectBySlug(slug))) return 'One or more subjects are not in the JAMB catalogue.';
  return null;
}

export function targetLabel(target: number | null | undefined) {
  if (!target) return 'Not set';
  if (target >= 320) return 'High ambition';
  if (target >= 300) return 'Competitive';
  if (target >= 280) return 'Strong target';
  if (target >= 260) return 'Building momentum';
  return 'Getting started';
}
