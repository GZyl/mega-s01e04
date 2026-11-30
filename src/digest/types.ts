// The contract for plan morning-digest § 1. Every part of § 2 builds against this file.

export type RunStatus = 'ok' | 'retry' | 'fail';

// One row per job in a night's run log.
export type DigestRow = {
  job: string;
  owner: string | null;
  runs: number;
  retries: number;
  lastStatus: RunStatus;
  lastError: string | null;
  first: string;
  last: string;
};

export type Night = {
  night: string;
  rows: DigestRow[];
  // Lines per status, across every job.
  lines: Record<RunStatus, number>;
  // Lines that didn't parse: counted, never thrown.
  badLines: number;
};

// null when the night has no file in runsDir.
export type ReadNight = (runsDir: string, night: string) => Night | null;
