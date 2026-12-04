const { collections } = require('../config/db');

function normalizePhone(val) {
  const digits = String(val || '').replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

function normalizeEmail(val) {
  return String(val || '').trim().toLowerCase();
}

function normalizeSource(val, fallback = 'DIRECT') {
  const upper = String(val || '').trim().toUpperCase();
  if (!upper) return fallback;
  if (upper === 'BOTH' || upper.includes('BOTH') || (upper.includes('RSAT') && (upper.includes('RANKEX') || upper.includes('RANKER')))) {
    return 'BOTH';
  }
  if (upper === 'RSAT' || upper.includes('RSAT')) return 'RSAT';
  if (upper === 'RANKEX' || upper.includes('RANKEX') || upper.includes('RANKER')) return 'RANKEX';
  if (upper === 'DIRECT' || upper === 'NORMAL' || upper === 'NONE') return 'DIRECT';
  return fallback;
}

function getContactKeys(record) {
  if (!record) return { phones: [], email: '' };
  const phones = [record.mobile, record.studentMobile, record.parentMobile]
    .map(normalizePhone)
    .filter((p) => p.length >= 10);
  const email = normalizeEmail(record.email);
  return { phones: Array.from(new Set(phones)), email };
}

function contactsOverlap(a, b) {
  const ka = getContactKeys(a);
  const kb = getContactKeys(b);
  if (ka.phones.some((p) => kb.phones.includes(p))) return true;
  if (ka.email && kb.email && ka.email === kb.email) return true;
  if (a.studentId && b.studentId && a.studentId === b.studentId) return true;
  if (a.rollNumber && b.rollNumber && a.rollNumber === b.rollNumber) return true;
  return false;
}

/**
 * Compute unified enrollment & source attribution (RSAT / RANKEX / BOTH / DIRECT)
 * for an RSAT or RANKEX candidate record.
 */
function computeCandidateAttribution(reg, { rsatList = [], rankxList = [], admissionsList = [], usersList = [] } = {}) {
  const inRsat = rsatList.some((r) => contactsOverlap(reg, r));
  const inRankx = rankxList.some((r) => contactsOverlap(reg, r));

  const admission = admissionsList.find(
    (a) =>
      contactsOverlap(reg, a) ||
      (reg.rollNumber && a.officeRemarks && a.officeRemarks.includes(reg.rollNumber))
  );

  const enrolledUser = usersList.find(
    (u) => u && u.role === 'student' && u.isEnrolled && contactsOverlap(reg, u)
  );

  const admApproved = Boolean(
    admission &&
      (admission.isEnrolled ||
        ['APPROVED', 'FEE_PAID', 'ENROLLED'].includes(String(admission.status || '').toUpperCase()))
  );

  const isEnrolled = Boolean(reg.isEnrolled || admApproved || enrolledUser);

  const autoDetected =
    inRsat && inRankx ? 'BOTH' : inRsat ? 'RSAT' : inRankx ? 'RANKEX' : 'DIRECT';

  let enrollmentSource = autoDetected;
  if (reg.admissionSource) {
    enrollmentSource = normalizeSource(reg.admissionSource, autoDetected);
  } else if (admission?.admissionSource) {
    enrollmentSource = normalizeSource(admission.admissionSource, autoDetected);
  }

  // Upgrade to BOTH automatically if student exists in both exam registries and explicit source wasn't DIRECT
  if (inRsat && inRankx && enrollmentSource !== 'DIRECT') {
    enrollmentSource = 'BOTH';
  }

  const enrolledInfo = isEnrolled
    ? {
        admissionNo: reg.admissionNo || admission?.applicationNo || enrolledUser?.admissionNo || reg.rollNumber || 'ENROLLED',
        studentId: reg.studentId || admission?.studentId || enrolledUser?.studentId || '',
        batchName:
          reg.batchName ||
          admission?.batchName ||
          enrolledUser?.batchName ||
          `${reg.stream || 'NEET'} Achiever Batch 2026-27`,
        centre: admission?.centre || reg.centreName || enrolledUser?.centreName || 'Vijay Nagar Main Campus',
        enrolledAt: reg.enrolledAt || admission?.enrolledAt || admission?.updatedAt || new Date().toISOString(),
        source: enrollmentSource
      }
    : null;

  return {
    inRsat,
    inRankx,
    isEnrolled,
    enrollmentSource,
    admissionId: admission?.id || reg.admissionId || null,
    enrolledInfo
  };
}

/**
 * Compute detected & effective admissionSource for an admission record.
 */
function computeAdmissionAttribution(adm, { rsatList = [], rankxList = [] } = {}) {
  const hasRsat = rsatList.some((r) => contactsOverlap(adm, r));
  const hasRankx = rankxList.some((r) => contactsOverlap(adm, r));
  const detectedSource =
    hasRsat && hasRankx ? 'BOTH' : hasRsat ? 'RSAT' : hasRankx ? 'RANKEX' : 'DIRECT';

  const admissionSource = adm.admissionSource
    ? normalizeSource(adm.admissionSource, detectedSource)
    : detectedSource;

  return { hasRsat, hasRankx, detectedSource, admissionSource };
}

/**
 * Sync enrollment flag & admissionSource onto matching RSAT and RANKEX records.
 */
function syncEnrollmentAcrossExamRecords({
  mobile,
  studentMobile,
  parentMobile,
  email,
  studentId,
  admissionNo,
  admissionId,
  batchName,
  centre,
  admissionSource,
  isEnrolled = true
}) {
  const targetRef = { mobile, studentMobile, parentMobile, email, studentId };
  const allRsat = collections.rsatRegistrations.find();
  const allRankx = collections.rankXRegistrations.find();

  const matchingRsat = allRsat.filter((r) => contactsOverlap(targetRef, r));
  const matchingRankx = allRankx.filter((r) => contactsOverlap(targetRef, r));

  const autoSource =
    matchingRsat.length > 0 && matchingRankx.length > 0
      ? 'BOTH'
      : matchingRsat.length > 0
      ? 'RSAT'
      : matchingRankx.length > 0
      ? 'RANKEX'
      : 'DIRECT';

  const finalSource = admissionSource ? normalizeSource(admissionSource, autoSource) : autoSource;
  const now = new Date().toISOString();

  const patch = {
    isEnrolled: Boolean(isEnrolled),
    admissionSource: finalSource,
    ...(isEnrolled ? { enrolledAt: now } : {}),
    ...(admissionNo ? { admissionNo } : {}),
    ...(admissionId ? { admissionId } : {}),
    ...(studentId ? { studentId } : {}),
    ...(batchName ? { batchName } : {}),
    ...(centre ? { centre } : {})
  };

  matchingRsat.forEach((r) => {
    collections.rsatRegistrations.findByIdAndUpdate(r.id, patch);
  });
  matchingRankx.forEach((r) => {
    collections.rankXRegistrations.findByIdAndUpdate(r.id, patch);
  });

  return {
    matchedRsatCount: matchingRsat.length,
    matchedRankxCount: matchingRankx.length,
    finalSource
  };
}

module.exports = {
  normalizePhone,
  normalizeEmail,
  normalizeSource,
  contactsOverlap,
  computeCandidateAttribution,
  computeAdmissionAttribution,
  syncEnrollmentAcrossExamRecords
};
