export interface Brief {
  id: string;
  title: string;
  body: string;
  /** Present when the row came from this visitor's CSV import. */
  imported?: boolean;
}

export interface Project {
  id: string;
  title: string;
  client: string;
  year: number;
  summary: string;
  tags: string[];
  outcomes: string[];
  stack: string[];
}

export interface Match {
  projectId: string;
  why: string;
}

export interface Analysis {
  requirements: string[];
  matches: Match[];
  questions: string[];
}

export type Status = 'new' | 'follow-up' | 'pass';

export const STATUS_LABEL: Record<Status, string> = {
  new: 'New',
  'follow-up': 'Follow-up',
  pass: 'Pass',
};

export interface ToolCallTrace {
  tool: 'search_library' | 'get_engagement';
  input: string;
  output: string;
}

export type AnalysisSource = 'byok' | 'mock' | 'shared' | 'seeded';
