export const ADMISSION_SOURCE_OPTIONS = [
  { value: 'DIRECT', label: 'Direct / Normal', shortLabel: 'Direct' },
  { value: 'RSAT', label: 'Via RSAT', shortLabel: 'RSAT' },
  { value: 'RANKEX', label: 'Via RANKEX', shortLabel: 'RANKEX' },
  { value: 'BOTH', label: 'RSAT + RANKEX (Both)', shortLabel: 'RSAT + RANKEX' },
];

export function normalizeSourceKey(source) {
  const raw = String(source || '').trim().toUpperCase();
  if (!raw) return 'DIRECT';
  if (raw === 'BOTH' || (raw.includes('RSAT') && (raw.includes('RANKEX') || raw.includes('RANKER')))) {
    return 'BOTH';
  }
  if (raw.includes('RSAT')) return 'RSAT';
  if (raw.includes('RANKEX') || raw.includes('RANKER')) return 'RANKEX';
  return 'DIRECT';
}

export function getSourceMeta(source) {
  const key = normalizeSourceKey(source);
  switch (key) {
    case 'BOTH':
      return {
        key: 'BOTH',
        label: 'RSAT + RANKEX',
        enrolledLabel: 'Enrolled via RSAT + RANKEX',
        badgeClass: 'bg-purple-100 text-purple-800 border border-purple-200',
      };
    case 'RSAT':
      return {
        key: 'RSAT',
        label: 'Via RSAT',
        enrolledLabel: 'Enrolled via RSAT',
        badgeClass: 'bg-red-100 text-red-700 border border-red-200',
      };
    case 'RANKEX':
      return {
        key: 'RANKEX',
        label: 'Via RANKEX',
        enrolledLabel: 'Enrolled via RANKEX',
        badgeClass: 'bg-amber-100 text-amber-800 border border-amber-200',
      };
    default:
      return {
        key: 'DIRECT',
        label: 'Direct / Normal',
        enrolledLabel: 'Enrolled (Direct)',
        badgeClass: 'bg-slate-100 text-slate-700 border border-slate-200',
      };
  }
}

export function formatCandidateForCopy(record, contextLabel = 'Candidate') {
  if (!record) return '';
  const name = record.studentName || record.fullName || 'N/A';
  const rollOrId = record.rollNumber || record.admissionNo || record.registrationNo || record.id || 'N/A';
  const mobile = record.mobile || record.studentMobile || 'N/A';
  const email = record.email || 'N/A';
  const stream = record.stream || 'N/A';
  const targetClass = record.targetClass || record.className || 'N/A';
  const school = record.schoolName || record.schoolBoard || '';
  const isEnrolled = Boolean(record.isEnrolled || record.enrolledInfo || record.status === 'ENROLLED');
  const sourceKey = record.enrollmentSource || record.admissionSource || record.detectedExamSource || '';
  const sourceLabel = sourceKey ? getSourceMeta(sourceKey).label : 'Direct / Normal';

  const lines = [
    `*${contextLabel} Details*`,
    `Name: ${name}`,
    `ID / Roll No: ${rollOrId}`,
    `Mobile: ${mobile}`,
    `Email: ${email}`,
    `Class / Stream: ${targetClass} (${stream})`,
  ];

  if (school) lines.push(`School / Board: ${school}`);
  if (record.feeStatus || record.paymentStatus || record.feePaid !== undefined) {
    lines.push(`Fee Status: ${record.paymentStatus || record.feeStatus || 'PENDING'}${record.feePaid ? ` (Rs. ${record.feePaid})` : ''}`);
  }
  if (record.scholarshipPercent !== undefined && record.scholarshipPercent !== null) {
    lines.push(`Scholarship: ${record.scholarshipPercent}%`);
  }
  if (record.examDate || record.examTiming) {
    lines.push(`Exam Slot: ${[record.examDate, record.examTiming].filter(Boolean).join(' ')}`);
  }
  if (record.centre || record.centreName) {
    lines.push(`Centre: ${record.centre || record.centreName}`);
  }
  if (record.examMode) {
    lines.push(`Exam Mode: ${record.examMode}`);
  }
  if (record.inRsat && record.inRankx) {
    lines.push(`Also Registered: RSAT + RANKEX`);
  } else if (contextLabel === 'RSAT' && record.inRankx) {
    lines.push(`Also Registered: RANKEX`);
  } else if (contextLabel === 'RANKEX' && record.inRsat) {
    lines.push(`Also Registered: RSAT`);
  }
  lines.push(`Admission Status: ${isEnrolled ? `ENROLLED (${sourceLabel})` : 'Not Enrolled'}`);
  if (record.enrolledInfo?.batchName || record.batchName || record.enrolledBatch) {
    lines.push(`Batch: ${record.enrolledInfo?.batchName || record.batchName || record.enrolledBatch}`);
  }
  if (record.enrolledInfo?.admissionNo || record.admissionNo) {
    lines.push(`Admission No: ${record.enrolledInfo?.admissionNo || record.admissionNo}`);
  }
  if (record.officeNotes || record.notes) {
    lines.push(`Notes: ${record.officeNotes || record.notes}`);
  }
  return lines.join('\n');
}

export async function copyTextToClipboard(text) {
  if (!text) return false;
  if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  if (typeof document !== 'undefined') {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    document.body.removeChild(textarea);
    return ok;
  }
  return false;
}
