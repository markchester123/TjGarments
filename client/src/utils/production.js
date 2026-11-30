import { DEPARTMENTS, DEPT_LABELS } from './constants';

// Helpers for the department-based production flow.
// Pieces move: Not started -> Cutting -> Printing -> Sewing -> Finishing -> Ready for release.

export const NOT_STARTED = 'Not started';

export const deptLabel = (d) => DEPT_LABELS[d] || d;

export const emptyDept = () => Object.fromEntries(DEPARTMENTS.map((d) => [d, 0]));

// The department a transfer is deducted from. Cutting is fed by "Not started" (returns null).
export function previousDept(dept) {
  const i = DEPARTMENTS.indexOf(dept);
  return i > 0 ? DEPARTMENTS[i - 1] : null;
}

export const sumDept = (dept) => DEPARTMENTS.reduce((n, d) => n + (Number(dept?.[d]) || 0), 0);

// Pieces still being worked on (everything except Ready for release)
export const inProductionPieces = (dept) => sumDept(dept) - (Number(dept?.Ready) || 0);
