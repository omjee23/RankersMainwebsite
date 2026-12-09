const { collections } = require('../config/db');
const { successResponse, errorResponse } = require('../utils/apiResponse');
const { generateAdmitCardQR } = require('../services/qrCodeService');
const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../middlewares/authMiddleware');
const {
  computeCandidateAttribution,
  computeAdmissionAttribution,
  syncEnrollmentAcrossExamRecords,
  normalizeSource,
  contactsOverlap
} = require('../utils/enrollmentAttribution');
const {
  getCategoryPapers,
  getActiveLivePaperId,
  createCategoryPaper,
  updateCategoryPaper,
  setPaperLiveStatus,
  deleteCategoryPaper
} = require('../services/examPaperService');

/**
 * Get currently active live RSAT Exam ID configured by Admin
 */
function getActiveRsatExamId() {
  return getActiveLivePaperId('RSAT');
}

function getConfiguredRsatFee() {
  const cms = collections.cmsContent.findOne({ id: 'site-cms-content' });
  const configured = cms?.feeConfig?.rsatFee;
  return configured !== undefined && configured !== null && !Number.isNaN(Number(configured))
    ? Number(configured)
    : 100;
}

/**
 * Register for RSAT Online Scholarship Exam with ₹100 fee
 */
async function registerRSAT(req, res, next) {
  try {
    const {
      fullName,
      mobile,
      targetClass,
      stream,
      schoolName,
      preferredCentre,
      paymentMode,
      transactionId,
      orderId,
      gateway,
      scheduledDate,
      scheduledTimeSlot,
      scheduleMode
    } = req.body;

    // Identify student (from auth token or request body)
    let studentId = req.user ? req.user.id : null;
    let studentName = (req.user ? req.user.fullName : fullName) || 'RSAT Aspirant';
    let studentMobile = (req.user ? req.user.mobile : mobile);

    if (!studentMobile) {
      return errorResponse(res, 'Student mobile number is required', 400);
    }

    // Auto-create or link user account if not existing
    let user = collections.users.findOne({ mobile: studentMobile });
    if (!user) {
      user = collections.users.create({
        fullName: studentName,
        mobile: studentMobile,
        role: 'student',
        targetClass: targetClass || 'Class 11',
        targetStream: stream || 'NEET',
        schoolName: schoolName || '',
        verifiedAt: new Date().toISOString()
      });
      studentId = user.id;
    } else {
      studentId = user.id;
      studentName = user.fullName || studentName;
    }

    // Generate JWT token so student can immediately log in
    const token = jwt.sign(
      {
        id: user.id,
        mobile: user.mobile,
        fullName: user.fullName,
        role: user.role || 'student',
        targetStream: stream || user.targetStream || 'NEET',
        targetClass: targetClass || user.targetClass || 'Class 11'
      },
      JWT_SECRET,
      { expiresIn: '60d' }
    );

    // Check if already registered
    let registration = collections.rsatRegistrations.findOne({ studentId });
    const regCount = collections.rsatRegistrations.countDocuments() + 1;
    const rollNumber = registration ? registration.rollNumber : `RSAT-2026-${String(regCount).padStart(4, '0')}`;
    const configuredFee = getConfiguredRsatFee();

    // Check existing Cashfree ledger record so we don't duplicate payments or lose exact amount
    const existingPayment = (orderId ? (collections.payments.findOne({ orderId }) || collections.payments.findOne({ transactionId: orderId })) : null) ||
      (transactionId ? (collections.payments.findOne({ cfPaymentId: transactionId }) || collections.payments.findOne({ transactionId })) : null);
    const actualFeePaid = existingPayment?.amount ? Number(existingPayment.amount) : configuredFee;
    const txnId = transactionId || `TXN-RSAT-${actualFeePaid}-${Math.floor(100000 + Math.random() * 900000)}`;

    const qrCodeDataUrl = await generateAdmitCardQR({
      exam: 'RSAT',
      rollNumber,
      studentName,
      mobile: studentMobile,
      stream: stream || user.targetStream || 'NEET',
      verified: true
    });

    const registrationData = {
      studentId,
      rollNumber,
      studentName,
      mobile: studentMobile,
      email: req.body.email || user.email || '',
      targetClass: targetClass || user.targetClass || 'Class 11',
      stream: stream || user.targetStream || 'NEET',
      schoolName: schoolName || user.schoolName || '',
      preferredCentre: preferredCentre || 'Vijay Nagar Main Campus',
      status: 'ACTIVE',
      funnelStatus: scheduledDate ? '3_SCHEDULED_AWAITING_EXAM' : '2_FEE_PAID_PENDING_SCHEDULE',
      feePaid: actualFeePaid,
      paymentStatus: 'PAID',
      paymentMode: paymentMode || 'UPI_GATEWAY',
      gateway: gateway || existingPayment?.gateway || 'CASHFREE',
      orderId: orderId || existingPayment?.orderId || null,
      transactionId: txnId,
      qrCodeDataUrl,
      paidAt: new Date().toISOString(),
      examDurationMinutes: 45,
      scheduledSlot: scheduledDate ? {
        mode: scheduleMode || 'LATER',
        date: scheduledDate,
        timeSlot: scheduledTimeSlot || '10:00 AM',
        scheduledAt: new Date().toISOString()
      } : (registration?.scheduledSlot || null),
      registeredAt: registration ? registration.registeredAt : new Date().toISOString()
    };

    if (registration) {
      registration = collections.rsatRegistrations.findByIdAndUpdate(registration.id, registrationData);
    } else {
      registration = collections.rsatRegistrations.create(registrationData);
    }

    // Link existing Cashfree payment record instead of inserting duplicate ledger entry
    if (existingPayment) {
      collections.payments.findByIdAndUpdate(existingPayment.id, {
        studentId,
        studentName,
        mobile: studentMobile,
        purpose: existingPayment.purpose || 'RSAT_SCHOLARSHIP_EXAM_FEE',
        metadata: {
          ...(existingPayment.metadata || {}),
          rollNumber,
          stream: registration.stream,
          targetClass: registration.targetClass
        }
      });
    } else {
      collections.payments.create({
        studentId,
        studentName,
        mobile: studentMobile,
        amount: actualFeePaid,
        purpose: 'RSAT_SCHOLARSHIP_EXAM_FEE',
        status: 'SUCCESS',
        paymentMode: paymentMode || 'UPI',
        transactionId: txnId,
        orderId: orderId || null,
        metadata: {
          rollNumber,
          stream: registration.stream,
          targetClass: registration.targetClass
        },
        paidAt: new Date().toISOString()
      });
    }

    return successResponse(
      res,
      `RSAT Registration & ₹${actualFeePaid} payment completed! Exam portal unlocked.`,
      {
        registration,
        user,
        token,
        examId: getActiveRsatExamId(),
        unlocked: true
      },
      201
    );
  } catch (err) {
    next(err);
  }
}

/**
 * Get Student's RSAT status
 */
async function getMyRSAT(req, res, next) {
  try {
    const studentId = req.user.id;
    const registration = collections.rsatRegistrations.findOne({ studentId });

    return successResponse(res, 'RSAT status retrieved', registration);
  } catch (err) {
    next(err);
  }
}

/**
 * Check if mobile number has already paid RSAT fee
 */
async function checkRsatFeeStatus(req, res, next) {
  try {
    const { mobile } = req.params;
    if (!mobile) {
      return errorResponse(res, 'Mobile number required', 400);
    }

    const clean = String(mobile).trim();
    const cleanMobile = clean.replace(/\D/g, '').slice(-10);

    const reg = (cleanMobile ? collections.rsatRegistrations.findOne({ mobile: cleanMobile }) : null) ||
                collections.rsatRegistrations.findOne({ mobile: clean }) ||
                collections.rsatRegistrations.findOne({ email: clean.toLowerCase() }) ||
                collections.rsatRegistrations.findOne({ studentId: clean });

    const isPaid = Boolean(reg && reg.paymentStatus === 'PAID');
    const activeExamId = getActiveRsatExamId();

    return successResponse(res, 'RSAT Fee status checked', {
      isPaid,
      registration: reg || null,
      examId: activeExamId,
      activeExamId
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Schedule Exam Slot (Now vs Later)
 */
async function scheduleRsatSlot(req, res, next) {
  try {
    const studentId = req.user ? req.user.id : null;
    const { mobile, scheduledDate, scheduledTimeSlot, mode } = req.body;

    let reg = null;
    if (studentId) {
      reg = collections.rsatRegistrations.findOne({ studentId });
    }
    if (!reg && mobile) {
      reg = collections.rsatRegistrations.findOne({ mobile });
    }

    if (!reg) {
      return errorResponse(res, 'RSAT registration not found for student', 404);
    }

    const slotData = {
      mode: mode || 'LATER',
      date: scheduledDate || 'Tomorrow',
      timeSlot: scheduledTimeSlot || '10:00 AM',
      scheduledAt: new Date().toISOString()
    };

    const updated = collections.rsatRegistrations.findByIdAndUpdate(reg.id, {
      scheduledSlot: slotData,
      funnelStatus: reg.funnelStatus === '4_EXAM_COMPLETED' ? '4_EXAM_COMPLETED' : '3_SCHEDULED_AWAITING_EXAM'
    });

    return successResponse(res, 'RSAT Exam slot scheduled successfully', {
      registration: updated,
      scheduledSlot: slotData
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Get RSAT Notifications
 */
async function getRsatNotifications(req, res, next) {
  try {
    const studentId = req.user ? req.user.id : null;
    const mobile = req.query.mobile;

    let reg = null;
    if (studentId) {
      reg = collections.rsatRegistrations.findOne({ studentId });
    }
    if (!reg && mobile) {
      reg = collections.rsatRegistrations.findOne({ mobile });
    }

    const notifications = [];

    if (reg && reg.scheduledSlot && reg.scheduledSlot.mode === 'LATER') {
      notifications.push({
        id: 'notif-slot',
        title: '📅 RSAT Scholarship Exam Scheduled',
        message: `Your exam is confirmed for ${reg.scheduledSlot.date} at ${reg.scheduledSlot.timeSlot}. Please join 10 minutes prior with steady internet.`,
        timestamp: reg.scheduledSlot.scheduledAt || new Date().toISOString(),
        type: 'SLOT',
        unread: true
      });
    } else if (reg && reg.paymentStatus === 'PAID') {
      notifications.push({
        id: 'notif-ready',
        title: '⚡ RSAT Exam Hall Ready',
        message: 'Your RSAT registration fee of ₹100 is verified. You can launch your CBT exam anytime or schedule a preferred slot.',
        timestamp: reg.paidAt || new Date().toISOString(),
        type: 'ALERT',
        unread: true
      });
    }

    notifications.push({
      id: 'notif-study-mat',
      title: '📚 RSAT Diagnostic Materials Unlocked',
      message: 'Official RSAT Sample Mock Paper 2026 & High-Yield Formula Handbook are available in your RSAT Portal.',
      timestamp: new Date(Date.now() - 3600000).toISOString(),
      type: 'STUDY',
      unread: false
    });

    notifications.push({
      id: 'notif-scholarship-slab',
      title: '🏆 Win 100% Scholarship Rule',
      message: 'Score 90%+ marks in the RSAT test to earn a complete 100% Tuition Fee waiver on NEET / JEE courses.',
      timestamp: new Date(Date.now() - 86400000).toISOString(),
      type: 'SCHOLARSHIP',
      unread: false
    });

    return successResponse(res, 'Notifications retrieved', { notifications });
  } catch (err) {
    next(err);
  }
}

/**
 * Unified RSAT Command Centre Data (Admin)
 * Endpoint: GET /api/rsat/command-center
 */
async function getRSATCommandCenterData(req, res, next) {
  try {
    const { month = 'ALL' } = req.query; // 'ALL', '2026-10', '2026-09'

    const allRegistrations = collections.rsatRegistrations.find();
    const allRankXRegistrations = collections.rankXRegistrations.find();
    const allExams = collections.exams.find();
    const allSubmissions = collections.examSubmissions.find();
    const allAdmissions = collections.admissions.find();
    const allUsers = collections.users.find();

    // 1. Gather all available months from registrations
    const monthsSet = new Set();
    allRegistrations.forEach(r => {
      const dt = r.registeredAt || r.createdAt || r.paidAt;
      if (dt) monthsSet.add(dt.slice(0, 7));
    });
    const availableMonths = Array.from(monthsSet).sort().reverse();

    // 2. Filter registrations by month if specified
    const filteredRegistrations = allRegistrations.filter(r => {
      if (month === 'ALL') return true;
      const dt = r.registeredAt || r.createdAt || r.paidAt;
      return dt && dt.startsWith(month);
    });

    // 3. Map candidates with submissions & admissions
    let enrolledCount = 0;
    let attemptedCount = 0;
    let passedCount = 0;
    let scheduledCount = 0;
    let signedUpCount = filteredRegistrations.length;

    const candidates = filteredRegistrations.map(reg => {
      // Find submission for this candidate
      const submission = allSubmissions.find(s =>
        (s.studentId && s.studentId === reg.studentId) ||
        (s.mobile && s.mobile === reg.mobile) ||
        (reg.rollNumber && s.rollNumber === reg.rollNumber)
      );

      // Cross-exam & enrollment attribution (RSAT / RANKEX / BOTH / DIRECT)
      const attr = computeCandidateAttribution(reg, {
        rsatList: allRegistrations,
        rankxList: allRankXRegistrations,
        admissionsList: allAdmissions,
        usersList: allUsers
      });

      const hasScheduled = !!(reg.scheduledSlot && (reg.scheduledSlot.date || reg.scheduledSlot.mode));
      const hasAttempted = !!submission;
      const score = submission ? (submission.score !== undefined ? submission.score : 0) : null;
      const totalMarks = submission ? (submission.maxMarks || submission.totalMarks || 120) : null;
      const attemptedQs = submission ? ((submission.correctCount || 0) + (submission.incorrectCount || 0)) : 0;
      const accuracy = submission
        ? (submission.accuracyPercentage ?? (attemptedQs > 0 ? Math.round(((submission.correctCount || 0) / attemptedQs) * 100) : 0))
        : null;
      const pct = submission ? (submission.percentage ?? submission.scorePercentage ?? 0) : 0;
      const scholarship = submission?.scholarshipPercent || reg.scholarshipPercent || 0;
      const hasPassed = (scholarship >= 25) || (pct >= 40);
      const isEnrolled = attr.isEnrolled;

      if (hasScheduled) scheduledCount++;
      if (hasAttempted) attemptedCount++;
      if (hasPassed) passedCount++;
      if (isEnrolled) enrolledCount++;

      // Compute dynamic funnel stage
      let currentStage = '1_SIGNED_UP_ONLY';
      if (isEnrolled) {
        currentStage = '5_ENROLLED_IN_INSTITUTE';
      } else if (hasPassed) {
        currentStage = '4_SCHOLARSHIP_AWARDED';
      } else if (hasAttempted) {
        currentStage = '4_EXAM_COMPLETED';
      } else if (hasScheduled) {
        currentStage = '3_SCHEDULED_AWAITING_EXAM';
      } else if (reg.paymentStatus === 'PAID') {
        currentStage = '2_FEE_PAID_PENDING_SCHEDULE';
      }

      return {
        id: reg.id,
        studentId: reg.studentId,
        rollNumber: reg.rollNumber,
        studentName: reg.studentName,
        mobile: reg.mobile,
        email: reg.email || '',
        targetClass: reg.targetClass || 'Class 11',
        stream: reg.stream || 'NEET',
        schoolName: reg.schoolName || '',
        status: reg.status || 'ACTIVE',
        funnelStatus: currentStage,
        feePaid: reg.feePaid !== undefined ? reg.feePaid : 100,
        paymentStatus: reg.paymentStatus || 'PENDING',
        transactionId: reg.transactionId || '',
        scholarshipPercent: scholarship,
        scheduledSlot: reg.scheduledSlot || null,
        officeNotes: reg.officeNotes || '',
        inRsat: attr.inRsat,
        inRankx: attr.inRankx,
        isEnrolled,
        enrollmentSource: attr.enrollmentSource,
        admissionSource: attr.enrollmentSource,
        examResult: submission ? {
          submissionId: submission.id,
          score,
          totalMarks,
          accuracy,
          scorePercentage: pct,
          scholarshipPercent: scholarship,
          submittedAt: submission.submittedAt || submission.createdAt
        } : null,
        enrolledInfo: attr.enrolledInfo,
        registeredAt: reg.registeredAt || reg.createdAt
      };
    });

    // 4. RSAT Papers (Live & Draft with uploaded question counts)
    const rsatPapers = getCategoryPapers('RSAT');

    // 5. Enrolled students attributed to RSAT (includes RSAT & BOTH)
    const enrolledFromAdm = allAdmissions
      .filter((a) => {
        const isAdmEnrolled = a.isEnrolled || ['APPROVED', 'FEE_PAID', 'ENROLLED'].includes(String(a.status || '').toUpperCase());
        if (!isAdmEnrolled) return false;
        const admAttr = computeAdmissionAttribution(a, {
          rsatList: allRegistrations,
          rankxList: allRankXRegistrations
        });
        return admAttr.admissionSource === 'RSAT' || admAttr.admissionSource === 'BOTH' || admAttr.hasRsat;
      })
      .map((a) => {
        const admAttr = computeAdmissionAttribution(a, {
          rsatList: allRegistrations,
          rankxList: allRankXRegistrations
        });
        return {
          id: a.id,
          applicationNo: a.applicationNo,
          studentName: `${a.firstName || ''} ${a.lastName || ''}`.trim(),
          mobile: a.studentMobile || a.parentMobile,
          email: a.email,
          stream: a.stream,
          targetClass: a.targetClass,
          centre: a.centre || 'Vijay Nagar Main Campus',
          studentId: a.studentId,
          scholarshipApplied: a.scholarshipEligibility || '50% (RSAT)',
          batchName: a.batchName || 'Achiever Batch 2026-27',
          admissionSource: admAttr.admissionSource
        };
      });

    // Also include candidates manually marked enrolled in RSAT desk
    const extraEnrolled = candidates
      .filter((c) => c.isEnrolled && !enrolledFromAdm.some((e) => contactsOverlap(e, c)))
      .map((c) => ({
        id: c.id,
        applicationNo: c.enrolledInfo?.admissionNo || c.rollNumber,
        studentName: c.studentName,
        mobile: c.mobile,
        email: c.email,
        stream: c.stream,
        targetClass: c.targetClass,
        centre: c.enrolledInfo?.centre || 'Vijay Nagar Main Campus',
        studentId: c.enrolledInfo?.studentId || c.studentId || c.rollNumber,
        scholarshipApplied: `${c.scholarshipPercent || 0}% (RSAT)`,
        batchName: c.enrolledInfo?.batchName || `${c.stream} Achiever Batch 2026-27`,
        admissionSource: c.enrollmentSource || 'RSAT'
      }));

    const enrolledStudents = [...enrolledFromAdm, ...extraEnrolled];

    return successResponse(res, 'RSAT Command Center data retrieved', {
      selectedMonth: month,
      availableMonths,
      funnel: {
        signedUp: signedUpCount,
        scheduled: scheduledCount,
        attempted: attemptedCount,
        passed: passedCount,
        enrolled: enrolledStudents.length || enrolledCount
      },
      candidates,
      rsatPapers,
      enrolledStudents
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Create a new RSAT Exam Paper Pattern (Admin)
 * Endpoint: POST /api/rsat/create-paper
 */
async function createRSATPaper(req, res, next) {
  try {
    const { title } = req.body || {};
    if (!title || !String(title).trim()) {
      return errorResponse(res, 'Paper title is required', 400);
    }

    const newPaper = createCategoryPaper('RSAT', {
      ...(req.body || {}),
      makeActive: Boolean(req.body?.makeActive)
    });

    return successResponse(res, 'New RSAT Exam Paper created! Upload your CBT questions now.', newPaper, 201);
  } catch (err) {
    next(err);
  }
}

/**
 * Edit / Update RSAT Exam Paper Metadata (Admin)
 * Endpoint: PUT /api/rsat/paper/:id
 */
async function updateRSATPaper(req, res, next) {
  try {
    const updated = updateCategoryPaper(req.params.id, req.body || {});
    if (!updated) {
      return errorResponse(res, 'RSAT paper not found', 404);
    }
    return successResponse(res, 'RSAT paper updated successfully', updated);
  } catch (err) {
    next(err);
  }
}

/**
 * Set RSAT Paper Live or Draft (Admin)
 * Endpoint: PUT /api/rsat/set-active-paper/:id
 */
async function setActiveRSATPaper(req, res, next) {
  try {
    const makeLive = req.body?.active !== undefined ? Boolean(req.body.active) : true;
    const result = setPaperLiveStatus('RSAT', req.params.id, makeLive);
    if (result.error) {
      return errorResponse(res, result.error, result.status || 400);
    }
    return successResponse(
      res,
      makeLive
        ? `RSAT Paper "${result.paper.title}" is now LIVE on the student portal!`
        : `RSAT Paper "${result.paper.title}" moved to Draft (hidden from students).`,
      result.paper
    );
  } catch (err) {
    next(err);
  }
}

/**
 * Delete RSAT Exam Paper & its questions (Admin)
 * Endpoint: DELETE /api/rsat/paper/:id
 */
async function deleteRSATPaper(req, res, next) {
  try {
    const removed = deleteCategoryPaper(req.params.id);
    if (!removed) {
      return errorResponse(res, 'RSAT paper not found', 404);
    }
    return successResponse(res, 'RSAT paper and its questions deleted', { id: req.params.id });
  } catch (err) {
    next(err);
  }
}

/**
 * Admin: Update / Edit RSAT Candidate Details & Enrollment Status
 * Endpoint: PUT /api/rsat/candidate/:id
 */
async function updateRSATCandidate(req, res, next) {
  try {
    const { id } = req.params;
    const existing = collections.rsatRegistrations.findById(id);
    if (!existing) {
      return errorResponse(res, 'RSAT candidate not found', 404);
    }

    const allowedFields = [
      'studentName',
      'mobile',
      'email',
      'stream',
      'targetClass',
      'schoolName',
      'rollNumber',
      'paymentStatus',
      'feePaid',
      'scholarshipPercent',
      'isEnrolled',
      'batchName',
      'admissionNo',
      'officeNotes'
    ];

    const patch = {};
    allowedFields.forEach((key) => {
      if (req.body[key] !== undefined) {
        patch[key] = req.body[key];
      }
    });

    if (req.body.admissionSource !== undefined) {
      patch.admissionSource = normalizeSource(req.body.admissionSource, 'RSAT');
    }
    if (patch.feePaid !== undefined) {
      patch.feePaid = Number(patch.feePaid) || 0;
    }
    if (patch.scholarshipPercent !== undefined) {
      patch.scholarshipPercent = Number(patch.scholarshipPercent) || 0;
    }
    if (patch.isEnrolled !== undefined) {
      patch.isEnrolled = Boolean(patch.isEnrolled);
      if (patch.isEnrolled && !existing.enrolledAt) {
        patch.enrolledAt = new Date().toISOString();
      }
    }

    const updated = collections.rsatRegistrations.findByIdAndUpdate(id, patch);

    // Cross-sync enrollment & source to matching RANKEX / Admissions records
    if (patch.isEnrolled !== undefined || patch.admissionSource !== undefined || patch.batchName !== undefined) {
      syncEnrollmentAcrossExamRecords({
        mobile: updated.mobile,
        email: updated.email,
        studentId: updated.studentId,
        admissionNo: updated.admissionNo,
        batchName: updated.batchName,
        admissionSource: updated.admissionSource,
        isEnrolled: Boolean(updated.isEnrolled)
      });

      const matchedAdmissions = collections.admissions.find().filter((a) => contactsOverlap(updated, a));
      matchedAdmissions.forEach((a) => {
        collections.admissions.findByIdAndUpdate(a.id, {
          ...(updated.admissionSource ? { admissionSource: updated.admissionSource } : {}),
          ...(patch.isEnrolled !== undefined ? { isEnrolled: patch.isEnrolled } : {})
        });
      });
    }

    return successResponse(res, 'RSAT candidate updated successfully', updated);
  } catch (err) {
    next(err);
  }
}

/**
 * Admin: Delete RSAT Candidate Record
 * Endpoint: DELETE /api/rsat/candidate/:id
 */
async function deleteRSATCandidate(req, res, next) {
  try {
    const { id } = req.params;
    const removed = collections.rsatRegistrations.deleteById(id);
    if (!removed) {
      return errorResponse(res, 'RSAT candidate not found', 404);
    }
    return successResponse(res, 'RSAT candidate deleted successfully', { id });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  registerRSAT,
  getMyRSAT,
  checkRsatFeeStatus,
  scheduleRsatSlot,
  getRsatNotifications,
  getRSATCommandCenterData,
  createRSATPaper,
  updateRSATPaper,
  setActiveRSATPaper,
  deleteRSATPaper,
  updateRSATCandidate,
  deleteRSATCandidate
};

