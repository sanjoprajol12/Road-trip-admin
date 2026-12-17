// DEMONSTRATION DATA for the staff portal preview. Place names are real; every figure, report, rider, organiser
// and date is illustrative. Nothing here comes from or goes to the API. Each screen is replaced by its stage.
const DAY = 86_400_000;
const today = () => new Date(new Date().toISOString().slice(0, 10)).getTime();
export const daysAgo = (n: number) => new Date(today() - n * DAY).toISOString().slice(0, 10);
const daysAhead = (n: number) => daysAgo(-n);

export type PublishState = 'published' | 'draft' | 'in_review';
export interface DestinationRow {
  name: string;
  district: string;
  state: PublishState;
  routes: number;
  reviewedOn: string;
  /** Fields staff still have to fill; shown so missing data is never hidden. */
  missing: string[];
}
export const DESTINATIONS: DestinationRow[] = [
  {
    name: 'Bandipur',
    district: 'Tanahun',
    state: 'published',
    routes: 2,
    reviewedOn: daysAgo(12),
    missing: [],
  },
  {
    name: 'Daman',
    district: 'Makwanpur',
    state: 'published',
    routes: 1,
    reviewedOn: daysAgo(45),
    missing: [],
  },
  { name: 'Tansen', district: 'Palpa', state: 'published', routes: 1, reviewedOn: daysAgo(20), missing: [] },
  {
    name: 'Kalinchowk',
    district: 'Dolakha',
    state: 'published',
    routes: 1,
    reviewedOn: daysAgo(130),
    missing: ['cost estimate'],
  },
  {
    name: 'Muktinath',
    district: 'Mustang',
    state: 'published',
    routes: 1,
    reviewedOn: daysAgo(60),
    missing: [],
  },
  {
    name: 'Ilam',
    district: 'Ilam',
    state: 'in_review',
    routes: 0,
    reviewedOn: daysAgo(3),
    missing: ['route', 'difficulty'],
  },
  {
    name: 'Rara',
    district: 'Mugu',
    state: 'draft',
    routes: 0,
    reviewedOn: daysAgo(1),
    missing: ['route', 'cost estimate', 'season'],
  },
];

export interface ImportIssue {
  line: number;
  problem: 'gap' | 'no_elevation' | 'duplicate_point';
}
export const IMPORT_SAMPLE = {
  file: 'sample-kathmandu-daman.gpx',
  points: 1240,
  segments: 3,
  issues: [
    { line: 412, problem: 'gap' },
    { line: 413, problem: 'no_elevation' },
    { line: 980, problem: 'duplicate_point' },
  ] satisfies ImportIssue[],
};

export type Trust = 'unverified' | 'corroborated' | 'flagged';
export interface QueueItem {
  id: string;
  kind: 'road_report' | 'experience' | 'place';
  subject: string;
  author: string;
  submittedOn: string;
  observedOn: string;
  trust: Trust;
  reasons: (
    'conflicts_with_recent' | 'reported_by_riders' | 'new_contributor' | 'contains_contact_details'
  )[];
}
export const QUEUE: QueueItem[] = [
  {
    id: 'q-1',
    kind: 'road_report',
    subject: 'Muglin to Dumre: blocked by landslide',
    author: 'Sample rider C',
    submittedOn: daysAgo(0),
    observedOn: daysAgo(1),
    trust: 'flagged',
    reasons: ['conflicts_with_recent', 'reported_by_riders'],
  },
  {
    id: 'q-2',
    kind: 'road_report',
    subject: 'Hetauda to Daman: muddy after rain',
    author: 'Sample rider D',
    submittedOn: daysAgo(1),
    observedOn: daysAgo(2),
    trust: 'unverified',
    reasons: ['new_contributor'],
  },
  {
    id: 'q-3',
    kind: 'experience',
    subject: 'Three days to Tansen with a pillion',
    author: 'Sample rider E',
    submittedOn: daysAgo(2),
    observedOn: daysAgo(15),
    trust: 'unverified',
    reasons: ['contains_contact_details'],
  },
  {
    id: 'q-4',
    kind: 'place',
    subject: 'Sample tyre repair near Dumre',
    author: 'Sample rider A',
    submittedOn: daysAgo(4),
    observedOn: daysAgo(5),
    trust: 'corroborated',
    reasons: [],
  },
];

export const RULES = {
  version: 'demo-2026-12-07',
  weights: { time: 2, budget: 2, interest: 3, terrain: 3, confidence: 2 },
  missingValue: 0.3,
  safety: ['confirmed_closure', 'beyond_experience', 'difficulty_unknown'],
  relaxable: ['too_many_days', 'over_budget', 'out_of_season'],
} as const;

export interface EventRow {
  title: string;
  organiser: string;
  organiserVerified: boolean;
  date: string;
  capacity: number;
  joined: number;
  state: 'scheduled' | 'awaiting_review';
}
export const EVENTS: EventRow[] = [
  {
    title: 'Sample weekend ride to Bandipur',
    organiser: 'Sample riders club',
    organiserVerified: true,
    date: daysAhead(18),
    capacity: 20,
    joined: 17,
    state: 'scheduled',
  },
  {
    title: 'Sample roadside repair workshop',
    organiser: 'Sample mechanics collective',
    organiserVerified: true,
    date: daysAhead(9),
    capacity: 12,
    joined: 12,
    state: 'scheduled',
  },
  {
    title: 'Sample riders meetup',
    organiser: 'Sample community group',
    organiserVerified: false,
    date: daysAhead(30),
    capacity: 40,
    joined: 8,
    state: 'awaiting_review',
  },
];
