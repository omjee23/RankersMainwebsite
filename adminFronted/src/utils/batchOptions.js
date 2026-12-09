export const BATCH_OPTIONS = [
  { value: 'IIT_JEE', label: 'IIT-JEE (Main & Advanced)' },
  { value: 'NEET', label: 'NEET (Pre-Medical UG)' },
  { value: 'FOUNDATION', label: 'Foundation (Class 9th & 10th)' }
];

export function normalizeBatchKey(stream) {
  const s = String(stream || '').trim().toUpperCase();
  if (s.includes('FOUNDATION') || s.includes('PNCF') || s.includes('OTHER')) return 'FOUNDATION';
  if (s.includes('JEE')) return 'IIT_JEE';
  if (s.includes('NEET') || s.includes('MED')) return 'NEET';
  return 'ALL';
}

export function getClassesForBatch(stream, { includeAllOption = false } = {}) {
  const key = normalizeBatchKey(stream);
  if (key === 'FOUNDATION') {
    return [{ value: 'Class 9th & 10th', label: 'Class 9th & 10th' }];
  }
  if (key === 'IIT_JEE' || key === 'NEET') {
    return [
      { value: 'Class 11', label: 'Class 11th' },
      { value: 'Class 12', label: 'Class 12th' }
    ];
  }
  return [
    ...(includeAllOption ? [{ value: 'ALL', label: 'All Classes (9th–12th)' }] : []),
    { value: 'Class 11', label: 'Class 11th' },
    { value: 'Class 12', label: 'Class 12th' },
    { value: 'Class 9th & 10th', label: 'Class 9th & 10th (Foundation)' }
  ];
}

export function getSubjectsForBatch(stream) {
  const key = normalizeBatchKey(stream);
  if (key === 'IIT_JEE') return ['Physics', 'Chemistry', 'Mathematics'];
  if (key === 'NEET') return ['Physics', 'Chemistry', 'Biology'];
  if (key === 'FOUNDATION') return ['Physics', 'Chemistry', 'Mathematics', 'Biology'];
  return ['Physics', 'Chemistry', 'Mathematics'];
}

export function normalizeSubjectForBatch(stream, currentSubject) {
  const allowed = getSubjectsForBatch(stream);
  if (currentSubject && allowed.includes(currentSubject)) return currentSubject;
  return allowed[0];
}

export function normalizeClassForBatch(stream, rawClass, opts = {}) {
  const allowed = getClassesForBatch(stream, opts);
  const s = String(rawClass || '').trim().toLowerCase();
  const key = normalizeBatchKey(stream);

  if (key === 'FOUNDATION') return allowed[0].value;
  if (s.includes('12')) return 'Class 12';
  if (s.includes('11')) return 'Class 11';
  if (key === 'ALL' && (s.includes('9') || s.includes('10'))) return 'Class 9th & 10th';
  if (key === 'ALL' && s === 'all' && opts.includeAllOption) return 'ALL';
  return allowed[0].value;
}
