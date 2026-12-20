import type { Freshness } from './age';
import type { ImportIssue, PublishState, QueueItem, Trust } from './fixtures';

// Every text of the staff portal preview. It lives with the preview so a normal build never contains it.
export const p = {
  section: 'Product preview',
  badge: 'Demonstration data',
  banner:
    'Illustrative screens for stages not built yet. Nothing here reads or changes real data, and every action is disabled.',
  disabled: (stage: string) => `Available when ${stage} is built.`,
  nav: {
    content: 'Destinations and routes',
    moderation: 'Moderation queue',
    rules: 'Recommendation rules',
    events: 'Events',
  },
  freshness: {
    fresh: 'Reviewed recently',
    ageing: 'Review ageing',
    outdated: 'Review overdue',
  } satisfies Record<Freshness, string>,
  daysAgo: (n: number) => (n === 0 ? 'today' : n === 1 ? '1 day ago' : `${n} days ago`),

  content: {
    title: 'Destinations and routes',
    intro:
      'Staff publish destinations and routes after checking them. Missing values stay visible instead of being guessed.',
    stage: 'S4 Destinations and S5 Routes',
    cols: {
      name: 'Destination',
      state: 'State',
      routes: 'Routes',
      reviewed: 'Last review',
      missing: 'Still missing',
    },
    state: { published: 'Published', draft: 'Draft', in_review: 'In review' } satisfies Record<
      PublishState,
      string
    >,
    nothingMissing: 'Nothing',
    newDestination: 'New destination',
    importTitle: 'Route import check (GPX)',
    importIntro:
      'An uploaded track is checked before anyone can publish it. Problems are listed by line; nothing is fixed silently.',
    importSummary: (file: string, points: number, segments: number) =>
      `${file}: ${points.toLocaleString('en')} points in ${segments} segments.`,
    issue: {
      gap: 'Gap of more than 2 km between points',
      no_elevation: 'Point without elevation',
      duplicate_point: 'Repeated point',
    } satisfies Record<ImportIssue['problem'], string>,
    line: (n: number) => `Line ${n}`,
    publish: 'Publish route',
  },

  moderation: {
    title: 'Moderation queue',
    intro:
      'Rider contributions wait here before they are published or when other riders flag them. The oldest observation is not always the oldest submission.',
    stage: 'S6 Contributions and trust',
    cols: {
      subject: 'Contribution',
      author: 'By',
      observed: 'Observed',
      reasons: 'Why it is here',
      trust: 'Trust',
    },
    kind: { road_report: 'Road report', experience: 'Experience', place: 'Place' } satisfies Record<
      QueueItem['kind'],
      string
    >,
    trust: { unverified: 'Unverified', corroborated: 'Corroborated', flagged: 'Flagged' } satisfies Record<
      Trust,
      string
    >,
    reason: {
      conflicts_with_recent: 'Conflicts with a recent report',
      reported_by_riders: 'Flagged by riders',
      new_contributor: 'First contribution',
      contains_contact_details: 'May contain contact details',
    } satisfies Record<QueueItem['reasons'][number], string>,
    routine: 'Routine check',
    observedBefore: (n: number) =>
      n === 0 ? 'Submitted the same day' : `Submitted ${n} ${n === 1 ? 'day' : 'days'} later`,
    approve: 'Approve',
    reject: 'Reject',
  },

  rules: {
    title: 'Recommendation rules',
    intro:
      'Recommendations are ranked by versioned, explainable rules. Every result records the version it used, so a ranking can be explained later.',
    stage: 'the recommendation stage (PRODUCT_REQUIREMENTS §3, not yet scheduled in the roadmap)',
    version: 'Active version',
    weights: 'Weights',
    factor: {
      time: 'Fits the days available',
      budget: 'Fits the budget',
      interest: 'Matches interests',
      terrain: 'Suits experience and surface',
      confidence: 'Quality of the data',
    },
    missing: (v: number) =>
      `A missing value scores ${v} for its factor: a penalty, never an invented number.`,
    safetyTitle: 'Never relaxed',
    safetyIntro: 'These exclusions protect riders; the engine never offers to loosen them.',
    relaxTitle: 'Can be relaxed',
    relaxIntro: 'When nothing fits, the engine says which of these would change the answer.',
    exclusion: {
      confirmed_closure: 'Officially confirmed closure',
      beyond_experience: 'Harder than the rider’s experience',
      difficulty_unknown: 'Difficulty unknown, for beginners',
      too_many_days: 'Needs more days',
      over_budget: 'Over budget',
      out_of_season: 'Out of season',
    },
    newVersion: 'Draft a new version',
  },

  events: {
    title: 'Events',
    intro: 'Group rides and workshops. An organiser is verified before their events show a verified label.',
    stage: 'S10 Events',
    cols: { title: 'Event', organiser: 'Organiser', date: 'Date', places: 'Places', state: 'State' },
    verified: 'Verified organiser',
    unverified: 'Not verified',
    places: (joined: number, capacity: number) => `${joined} of ${capacity}`,
    state: { scheduled: 'Scheduled', awaiting_review: 'Awaiting review' },
    cancel: 'Cancel event',
  },
};
