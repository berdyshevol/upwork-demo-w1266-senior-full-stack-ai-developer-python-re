import type { Analysis, Brief, Project } from './types';

/** Read-only seed data. Anonymized: client names are replaced by sector descriptions. */
export const SEEDED_BRIEFS: Brief[] = [
  {
    id: 'BR-1041',
    title: 'Subscription billing integration',
    body:
      'We sell a B2B scheduling tool and currently invoice customers by hand each month. ' +
      'We need recurring plans (monthly and annual) with a free trial, and customers must be able to upgrade or downgrade their plan mid-cycle and be charged fairly for the difference. ' +
      'When a card payment fails we want automatic retries and reminder emails before the account is paused. ' +
      'Customers should see their invoices and update their card in a self-service billing portal. ' +
      'Our backend is Python; about 600 paying accounts today.',
  },
  {
    id: 'BR-1042',
    title: 'CRM contact sync',
    body:
      'Our sales team works in HubSpot, but orders and account data live in our own web app (Postgres). ' +
      'We want contacts and companies kept in sync in both directions, close to real time. ' +
      'Duplicates created by sales reps should be merged rather than copied across, and we need a log of what changed and which side changed it. ' +
      'Roughly 40,000 contacts.',
  },
  {
    id: 'BR-1043',
    title: 'Drone-fleet firmware update service',
    body:
      'We operate a fleet of 40 delivery drones and need an over-the-air firmware rollout service for the flight controllers. ' +
      'Images must be signed, rolled out in stages by fleet group, and rolled back automatically if telemetry reports a failed boot. ' +
      'Flight controllers are STM32 running embedded C; the ground station is written in Rust.',
  },
];

export const PROJECTS: Project[] = [
  {
    id: 'P-201',
    title: 'SaaS billing migration',
    client: 'Project-management SaaS, ~4,000 subscribers',
    year: 2024,
    summary:
      'Moved a SaaS product from hand-rolled invoicing to Stripe Billing: recurring plans, mid-cycle plan changes with proration, and a dunning flow for failed payments.',
    tags: ['billing', 'subscriptions', 'subscription', 'recurring', 'stripe', 'proration', 'dunning', 'invoices', 'invoicing', 'payments', 'plans', 'trial'],
    outcomes: [
      'Migrated 4,000 active subscriptions with zero double charges',
      'Proration on upgrades and downgrades matched finance reconciliation to the cent',
      'Dunning emails and smart retries recovered 38% of failed payments in the first quarter',
      'Self-service customer portal for invoices and card updates',
    ],
    stack: ['Python', 'FastAPI', 'PostgreSQL', 'Stripe Billing', 'Celery'],
  },
  {
    id: 'P-202',
    title: 'Marketplace payouts ledger',
    client: 'Freelance marketplace, EU',
    year: 2023,
    summary:
      'Built a double-entry ledger for split payments and seller payouts, driven by payment-provider webhooks with idempotent reconciliation.',
    tags: ['payments', 'payouts', 'marketplace', 'ledger', 'webhooks', 'reconciliation', 'stripe', 'kyc'],
    outcomes: [
      'Idempotent webhook processing: no duplicate payouts across 1.2M events',
      'Daily reconciliation report replaced a manual spreadsheet',
    ],
    stack: ['Python', 'Django', 'PostgreSQL', 'Stripe Connect'],
  },
  {
    id: 'P-203',
    title: 'HubSpot ↔ Postgres two-way sync',
    client: 'B2B logistics platform',
    year: 2024,
    summary:
      'Two-way sync of contacts, companies and deals between HubSpot and the product database, with duplicate merging and a field-level change log.',
    tags: ['crm', 'hubspot', 'sync', 'contacts', 'companies', 'deals', 'duplicates', 'deduplication', 'webhooks', 'postgres'],
    outcomes: [
      'Sync latency under 30 seconds for 55,000 contacts',
      'Fuzzy duplicate detection merged 3,100 duplicate contacts',
      'Field-level audit log showing which system changed each value',
    ],
    stack: ['Python', 'FastAPI', 'PostgreSQL', 'HubSpot API', 'Redis'],
  },
  {
    id: 'P-204',
    title: 'Salesforce lead routing',
    client: 'Insurance broker',
    year: 2022,
    summary:
      'Routed inbound leads from web forms into Salesforce with territory rules, round-robin assignment and SLA alerts.',
    tags: ['crm', 'salesforce', 'leads', 'routing', 'forms', 'sales'],
    outcomes: ['Median lead response time cut from 6 hours to 20 minutes'],
    stack: ['Python', 'Salesforce API', 'AWS Lambda'],
  },
  {
    id: 'P-205',
    title: 'Support ticket triage assistant',
    client: 'E-commerce helpdesk, 30 agents',
    year: 2025,
    summary:
      'An LLM agent that classifies incoming support tickets, retrieves similar resolved tickets and drafts a reply for an agent to approve.',
    tags: ['llm', 'ai', 'agent', 'triage', 'support', 'tickets', 'classification', 'retrieval', 'rag'],
    outcomes: ['62% of drafted replies sent with no edits', 'First-response time down 41%'],
    stack: ['Python', 'Anthropic API', 'pgvector', 'FastAPI'],
  },
  {
    id: 'P-206',
    title: 'Clinic booking and reminders portal',
    client: 'Physiotherapy clinic group, 9 sites',
    year: 2023,
    summary:
      'Online appointment booking with SMS reminders, a waitlist that offers freed-up slots, and staff rota management.',
    tags: ['booking', 'appointments', 'scheduling', 'sms', 'reminders', 'waitlist', 'healthcare', 'clinic', 'patients'],
    outcomes: ['No-shows down 27% after SMS reminders', 'Waitlist refilled 70% of cancelled slots'],
    stack: ['Next.js', 'Python', 'PostgreSQL', 'Twilio'],
  },
  {
    id: 'P-207',
    title: 'Warehouse inventory ERP sync',
    client: 'Outdoor-gear retailer',
    year: 2022,
    summary:
      'Nightly and event-driven sync of stock levels and purchase orders between NetSuite and three warehouse systems.',
    tags: ['erp', 'netsuite', 'inventory', 'stock', 'warehouse', 'sync', 'etl', 'orders'],
    outcomes: ['Stock discrepancies down from 4% to 0.3%'],
    stack: ['Python', 'Airflow', 'PostgreSQL'],
  },
  {
    id: 'P-208',
    title: 'Contract document extraction',
    client: 'Commercial property manager',
    year: 2025,
    summary:
      'Extracted rent, break clauses and renewal dates from scanned lease PDFs with OCR plus an LLM, with a reviewer queue for low-confidence fields.',
    tags: ['ocr', 'extraction', 'documents', 'pdf', 'contracts', 'llm', 'ai', 'review'],
    outcomes: ['1,800 leases processed; reviewer touched 11% of fields'],
    stack: ['Python', 'Anthropic API', 'Tesseract', 'PostgreSQL'],
  },
];

/** Fallback output per seeded brief: used without a key, when a call fails, or as the mock model's answer. */
export const SEEDED_ANALYSES: Record<string, Analysis> = {
  'BR-1041': {
    requirements: [
      'Recurring plans, monthly and annual, with a free trial',
      'Plan changes (upgrade / downgrade) mid-cycle, charged fairly for the difference',
      'Failed-payment handling: automatic retries and reminder emails before pausing the account',
      'Self-service billing portal for invoices and card updates',
    ],
    matches: [
      {
        projectId: 'P-201',
        why: 'Handled proration on mid-cycle plan changes and a dunning flow for failed payments while migrating 4,000 subscriptions.',
      },
      {
        projectId: 'P-202',
        why: 'Built idempotent payment-webhook processing and reconciliation, the event plumbing recurring billing depends on.',
      },
    ],
    questions: [
      'Which payment provider? The brief does not name one.',
      'Do existing customers and their current billing dates need to be migrated?',
      'Which currencies and tax regions (VAT, US sales tax) must invoices support?',
    ],
  },
  'BR-1042': {
    requirements: [
      'Two-way sync of contacts and companies between HubSpot and the Postgres app',
      'Near real-time propagation of changes',
      'Merge duplicates created by sales reps instead of copying them',
      'Change log recording what changed and on which side',
    ],
    matches: [
      {
        projectId: 'P-203',
        why: 'Same shape of work: two-way HubSpot ↔ Postgres sync with duplicate merging and a field-level change log, at a similar 55,000-contact scale.',
      },
    ],
    questions: [
      'When the same field changes on both sides, which system wins?',
      'Are deals and custom HubSpot properties in scope, or only contacts and companies?',
      'Which HubSpot tier are you on (it limits API rate and webhooks)?',
    ],
  },
  'BR-1043': {
    requirements: [
      'Over-the-air firmware rollout to 40 drone flight controllers',
      'Signed firmware images',
      'Staged rollout by fleet group',
      'Automatic rollback when telemetry reports a failed boot',
    ],
    matches: [],
    questions: [
      'Does the STM32 bootloader already support A/B partitions for rollback?',
      'What connectivity do the drones have between flights (Wi-Fi at the depot, LTE)?',
      'Who holds the firmware signing keys today?',
    ],
  },
};

export function getProject(id: string): Project | undefined {
  return PROJECTS.find((p) => p.id === id);
}
