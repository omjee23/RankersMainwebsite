const { collections } = require('../config/db');

function getSubjectsForStream(stream) {
  const s = String(stream || '').trim().toUpperCase();
  if (s.includes('JEE')) return ['Physics', 'Chemistry', 'Mathematics'];
  if (s.includes('NEET') || s.includes('MED')) return ['Physics', 'Chemistry', 'Biology'];
  if (s.includes('FOUNDATION') || s.includes('PNCF') || s.includes('OTHER')) {
    return ['Physics', 'Chemistry', 'Mathematics', 'Biology'];
  }
  return ['Physics', 'Chemistry', 'Mathematics'];
}

const CATEGORY_DEFAULTS = {
  RSAT: {
    prefix: 'test-rsat',
    examType: 'RSAT',
    durationMinutes: 45,
    totalMarks: 120,
    totalQuestions: 30,
    subjects: ['Physics', 'Chemistry', 'Mathematics'],
    patternType: 'SCHOLARSHIP_RSAT',
    descriptionPrefix: 'Official RSAT scholarship aptitude test'
  },
  RANKEX: {
    prefix: 'test-rankex',
    examType: 'RANKEX',
    durationMinutes: 60,
    totalMarks: 160,
    totalQuestions: 40,
    subjects: ['Physics', 'Chemistry', 'Mathematics'],
    patternType: 'SCHOLARSHIP_RANKEX',
    descriptionPrefix: 'Official RANKEX Talent Search & Scholarship Examination'
  }
};

function getCategoryPapers(category) {
  const catUpper = String(category || '').toUpperCase();
  const keyLower = catUpper.toLowerCase();
  const allExams = collections.exams.find();
  const allQuestions = collections.questions.find();

  return allExams
    .filter((e) => e.category === catUpper || (e.id && e.id.toLowerCase().includes(keyLower)))
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
    .map((p) => {
      const cfg = CATEGORY_DEFAULTS[catUpper] || CATEGORY_DEFAULTS.RSAT;
      const uploadedQuestionsCount = allQuestions.filter((q) => q.testId === p.id).length;
      const isLive = Boolean(p.active && p.isPublishedToStudents !== false);
      return {
        id: p.id,
        title: p.title,
        examType: p.examType || cfg.examType,
        category: p.category || catUpper,
        stream: p.stream || 'ALL',
        targetClass: p.targetBatch || p.targetClass || 'Class 11',
        durationMinutes: p.durationMinutes || cfg.durationMinutes,
        totalMarks: p.totalMarks || cfg.totalMarks,
        totalQuestions: p.totalQuestions || cfg.totalQuestions,
        uploadedQuestionsCount,
        subjects: p.subjects || cfg.subjects,
        active: isLive,
        isPublishedToStudents: p.isPublishedToStudents !== false,
        scheduledDate: p.scheduledDate || 'Live 24x7',
        createdAt: p.createdAt || '2026-09-01T00:00:00Z'
      };
    });
}

function getActiveLivePaperId(category) {
  const catUpper = String(category || '').toUpperCase();
  const livePaper = collections.exams
    .find({ category: catUpper })
    .find((e) => e.active === true && e.isPublishedToStudents !== false);
  return livePaper ? livePaper.id : null;
}

function createCategoryPaper(category, payload = {}) {
  const catUpper = String(category || '').toUpperCase();
  const cfg = CATEGORY_DEFAULTS[catUpper] || CATEGORY_DEFAULTS.RSAT;
  const {
    title,
    stream = 'IIT_JEE',
    targetClass = 'Class 11',
    durationMinutes = cfg.durationMinutes,
    totalMarks = cfg.totalMarks,
    totalQuestions = cfg.totalQuestions,
    subjects,
    makeActive = false
  } = payload;

  const normalizedStream = String(stream || 'IIT_JEE').toUpperCase() === 'ALL' ? 'IIT_JEE' : String(stream || 'IIT_JEE').toUpperCase();
  const streamSubjects = getSubjectsForStream(normalizedStream);
  const paperId = `${cfg.prefix}-${Date.now()}`;
  const numQuestions = Math.max(1, Number(totalQuestions) || cfg.totalQuestions);
  const numMarks = Math.max(1, Number(totalMarks) || cfg.totalMarks);
  const marksPerCorrect = Number((numMarks / numQuestions).toFixed(2)) || 4;
  const isLive = Boolean(makeActive);

  if (isLive) {
    collections.exams.find({ category: catUpper }).forEach((e) => {
      collections.exams.findByIdAndUpdate(e.id, { active: false });
    });
  }

  return collections.exams.create({
    id: paperId,
    category: catUpper,
    title: String(title || '').trim(),
    examType: cfg.examType,
    stream: normalizedStream,
    subject: 'FULL_MOCK',
    targetBatch: targetClass,
    targetClass,
    durationMinutes: Math.max(5, Number(durationMinutes) || cfg.durationMinutes),
    totalMarks: numMarks,
    totalQuestions: numQuestions,
    maxAttemptsAllowed: numQuestions,
    subjects: Array.isArray(subjects) && subjects.length > 0 ? subjects : streamSubjects,
    sectionsConfig: {
      General: {
        mandatory: true,
        marksPerCorrect,
        negativeMarks: -1,
        type: 'MCQ'
      }
    },
    description: `${cfg.descriptionPrefix} for ${targetClass} students.`,
    active: isLive,
    isPublishedToStudents: isLive,
    customQuestionsOnly: true,
    scheduledDate: isLive ? 'Live 24x7' : 'Draft',
    patternType: cfg.patternType,
    createdAt: new Date().toISOString()
  });
}

function updateCategoryPaper(id, payload = {}) {
  const existing = collections.exams.findById(id);
  if (!existing) return null;

  const patch = {};
  if (payload.title !== undefined && String(payload.title).trim()) {
    patch.title = String(payload.title).trim();
  }
  if (payload.stream !== undefined) {
    patch.stream = String(payload.stream).toUpperCase() === 'ALL' ? 'IIT_JEE' : String(payload.stream).toUpperCase();
    patch.subjects = getSubjectsForStream(patch.stream);
  }
  if (payload.targetClass !== undefined) {
    patch.targetClass = payload.targetClass;
    patch.targetBatch = payload.targetClass;
  }
  if (payload.durationMinutes !== undefined) {
    patch.durationMinutes = Math.max(5, Number(payload.durationMinutes) || existing.durationMinutes || 45);
  }
  if (payload.totalQuestions !== undefined) {
    patch.totalQuestions = Math.max(1, Number(payload.totalQuestions) || existing.totalQuestions || 30);
    patch.maxAttemptsAllowed = patch.totalQuestions;
  }
  if (payload.totalMarks !== undefined) {
    patch.totalMarks = Math.max(1, Number(payload.totalMarks) || existing.totalMarks || 120);
  }
  if (Array.isArray(payload.subjects) && payload.subjects.length > 0) {
    patch.subjects = payload.subjects;
  }

  const finalQuestions = patch.totalQuestions || existing.totalQuestions || 30;
  const finalMarks = patch.totalMarks || existing.totalMarks || 120;
  patch.sectionsConfig = {
    ...(existing.sectionsConfig || {}),
    General: {
      mandatory: true,
      marksPerCorrect: Number((finalMarks / finalQuestions).toFixed(2)) || 4,
      negativeMarks: existing.sectionsConfig?.General?.negativeMarks ?? -1,
      type: 'MCQ',
      ...(existing.sectionsConfig?.General || {})
    }
  };
  if (patch.totalMarks !== undefined || patch.totalQuestions !== undefined) {
    patch.sectionsConfig.General.marksPerCorrect = Number((finalMarks / finalQuestions).toFixed(2)) || 4;
  }

  return collections.exams.findByIdAndUpdate(id, patch);
}

function setPaperLiveStatus(category, id, makeLive = true) {
  const catUpper = String(category || '').toUpperCase();
  const targetPaper = collections.exams.findById(id);
  if (!targetPaper) return { error: 'Paper not found', status: 404 };

  const shouldLive = Boolean(makeLive);
  if (shouldLive) {
    const questionCount = collections.questions.find({ testId: id }).length;
    if (questionCount === 0) {
      return {
        error: 'Please upload at least 1 question before making this paper Live for students.',
        status: 400
      };
    }

    collections.exams.find({ category: catUpper }).forEach((e) => {
      collections.exams.findByIdAndUpdate(e.id, { active: e.id === id });
    });
  }

  const updated = collections.exams.findByIdAndUpdate(id, {
    active: shouldLive,
    isPublishedToStudents: shouldLive,
    scheduledDate: shouldLive ? 'Live 24x7' : 'Draft'
  });

  return { paper: updated };
}

function deleteCategoryPaper(id) {
  const targetPaper = collections.exams.findById(id);
  if (!targetPaper) return false;

  const relatedQuestions = collections.questions.find({ testId: id });
  relatedQuestions.forEach((q) => {
    collections.questions.deleteById(q.id);
  });

  return collections.exams.deleteById(id);
}

module.exports = {
  getCategoryPapers,
  getActiveLivePaperId,
  createCategoryPaper,
  updateCategoryPaper,
  setPaperLiveStatus,
  deleteCategoryPaper
};
