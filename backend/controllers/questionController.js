const { collections } = require('../config/db');
const { csvToJson } = require('../utils/excelParser');
const { successResponse, errorResponse } = require('../utils/apiResponse');
const fs = require('fs');

function normalizeQuestionPayload(raw = {}, testIdFallback = null) {
  const {
    testId,
    examType,
    subject = 'General',
    section = 'Section A',
    questionType,
    topic = 'General',
    questionText = '',
    options = [],
    correctOption,
    correctAnswer,
    correctOptions,
    explanation = '',
    classLevel = 'Class 11',
    stream,
    rangeMin,
    rangeMax,
    tolerance,
    targetCategory = 'ALL',
    questionNumber
  } = raw;

  const cleanOptions = Array.isArray(options)
    ? options.map((opt) => String(opt || '').trim()).filter(Boolean)
    : [];

  const resolvedType =
    questionType ||
    (cleanOptions.length > 0
      ? 'MCQ'
      : rangeMin !== undefined && rangeMin !== null && rangeMax !== undefined && rangeMax !== null
        ? 'NAT_RANGE'
        : 'NUMERICAL');

  let resolvedCorrectOption = correctOption !== undefined && correctOption !== null ? Number(correctOption) : 0;
  if (cleanOptions.length > 0 && (Number.isNaN(resolvedCorrectOption) || resolvedCorrectOption < 0 || resolvedCorrectOption >= cleanOptions.length)) {
    resolvedCorrectOption = 0;
  }

  let resolvedCorrectAnswer = correctAnswer;
  if (resolvedType === 'MCQ') {
    resolvedCorrectAnswer = resolvedCorrectOption;
  } else if (resolvedType === 'MULTI_CORRECT') {
    resolvedCorrectAnswer = Array.isArray(correctAnswer)
      ? correctAnswer.map(Number).filter((n) => !Number.isNaN(n) && n >= 0 && n < cleanOptions.length)
      : Array.isArray(correctOptions)
        ? correctOptions.map(Number).filter((n) => !Number.isNaN(n) && n >= 0 && n < cleanOptions.length)
        : [resolvedCorrectOption];
  } else if (resolvedCorrectAnswer === undefined) {
    resolvedCorrectAnswer = correctOptions !== undefined ? correctOptions : '';
  }

  const resolvedStream =
    stream ||
    (examType === 'JEE_MAIN' || examType === 'JEE_ADVANCED'
      ? 'JEE'
      : examType === 'FOUNDATION'
        ? 'FOUNDATION'
        : 'NEET');

  return {
    testId: testId || testIdFallback || null,
    examType: examType || (stream === 'JEE' ? 'JEE_MAIN' : stream === 'FOUNDATION' ? 'FOUNDATION' : 'NEET'),
    subject: String(subject || 'General').trim(),
    section: section || 'Section A',
    questionType: resolvedType,
    topic: topic || 'General',
    questionText: String(questionText || '').trim(),
    options: cleanOptions,
    correctOption: resolvedCorrectOption,
    correctAnswer: resolvedCorrectAnswer,
    rangeMin: rangeMin !== undefined && rangeMin !== null && rangeMin !== '' ? Number(rangeMin) : null,
    rangeMax: rangeMax !== undefined && rangeMax !== null && rangeMax !== '' ? Number(rangeMax) : null,
    tolerance: tolerance !== undefined && tolerance !== null && tolerance !== '' ? Number(tolerance) : null,
    targetCategory: targetCategory || 'ALL',
    explanation: String(explanation || '').trim(),
    classLevel: classLevel || 'Class 11',
    stream: resolvedStream,
    ...(questionNumber !== undefined ? { questionNumber: Number(questionNumber) } : {})
  };
}

/**
 * Create a single question
 */
async function createQuestion(req, res, next) {
  try {
    const normalized = normalizeQuestionPayload(req.body);

    if (!normalized.subject || !normalized.questionText) {
      return errorResponse(res, 'Please provide subject and questionText.', 400);
    }

    if ((normalized.questionType === 'MCQ' || normalized.questionType === 'MULTI_CORRECT') && normalized.options.length < 2) {
      return errorResponse(res, 'MCQ questions require at least 2 non-empty options.', 400);
    }

    const question = collections.questions.create(normalized);
    return successResponse(res, 'Question added successfully', question, 201);
  } catch (err) {
    next(err);
  }
}

/**
 * Update an existing question (text, options, correct option, subject, etc.)
 * Endpoint: PUT /api/questions/:id
 */
async function updateQuestion(req, res, next) {
  try {
    const { id } = req.params;
    const existing = collections.questions.findById(id);
    if (!existing) {
      return errorResponse(res, 'Question not found', 404);
    }

    const merged = normalizeQuestionPayload({ ...existing, ...req.body }, existing.testId);
    if (!merged.questionText) {
      return errorResponse(res, 'questionText cannot be empty.', 400);
    }
    if ((merged.questionType === 'MCQ' || merged.questionType === 'MULTI_CORRECT') && merged.options.length < 2) {
      return errorResponse(res, 'MCQ questions require at least 2 non-empty options.', 400);
    }

    const updated = collections.questions.findByIdAndUpdate(id, merged);
    return successResponse(res, 'Question updated successfully', updated);
  } catch (err) {
    next(err);
  }
}

/**
 * Delete a question by ID
 * Endpoint: DELETE /api/questions/:id
 */
async function deleteQuestion(req, res, next) {
  try {
    const { id } = req.params;
    const deleted = collections.questions.deleteById(id);
    if (!deleted) {
      return errorResponse(res, 'Question not found', 404);
    }
    return successResponse(res, 'Question deleted successfully', { id });
  } catch (err) {
    next(err);
  }
}

/**
 * Batch save / replace all questions for a specific Exam Paper (Admin CBT Builder)
 * Endpoint: POST /api/questions/paper/:testId/batch
 */
async function batchSavePaperQuestions(req, res, next) {
  try {
    const { testId } = req.params;
    const exam = collections.exams.findById(testId);
    if (!exam) {
      return errorResponse(res, 'Exam paper not found', 404);
    }

    const incoming = Array.isArray(req.body?.questions) ? req.body.questions : [];
    const existingForPaper = collections.questions.find({ testId });
    const existingById = new Map(existingForPaper.map((q) => [q.id, q]));
    const keptIds = new Set();
    const savedQuestions = [];

    for (let i = 0; i < incoming.length; i += 1) {
      const item = incoming[i];
      if (!item || !String(item.questionText || '').trim()) {
        continue;
      }

      const normalized = normalizeQuestionPayload(
        {
          ...item,
          testId,
          examType: item.examType || exam.examType || 'RSAT',
          classLevel: item.classLevel || exam.targetBatch || exam.targetClass || 'Class 11',
          stream: item.stream || exam.stream || 'ALL',
          questionNumber: i + 1
        },
        testId
      );

      if ((normalized.questionType === 'MCQ' || normalized.questionType === 'MULTI_CORRECT') && normalized.options.length < 2) {
        return errorResponse(res, `Question ${i + 1} must have at least 2 options.`, 400);
      }

      if (item.id && existingById.has(item.id)) {
        const updated = collections.questions.findByIdAndUpdate(item.id, normalized);
        keptIds.add(item.id);
        savedQuestions.push(updated);
      } else {
        const created = collections.questions.create(normalized);
        keptIds.add(created.id);
        savedQuestions.push(created);
      }
    }

    // Remove questions deleted in the builder
    existingForPaper.forEach((q) => {
      if (!keptIds.has(q.id)) {
        collections.questions.deleteById(q.id);
      }
    });

    return successResponse(
      res,
      `Saved ${savedQuestions.length} CBT questions for "${exam.title}"`,
      {
        testId,
        uploadedQuestionsCount: savedQuestions.length,
        questions: savedQuestions
      }
    );
  } catch (err) {
    next(err);
  }
}

/**
 * Get all questions with optional filters (Admin / Faculty only)
 */
async function getQuestions(req, res, next) {
  try {
    const { testId, subject, classLevel, stream } = req.query;
    let questions = collections.questions.find();

    if (testId) questions = questions.filter((q) => q.testId === testId);
    if (subject) questions = questions.filter((q) => q.subject && q.subject.toLowerCase() === subject.toLowerCase());
    if (classLevel) questions = questions.filter((q) => q.classLevel === classLevel);
    if (stream) questions = questions.filter((q) => q.stream === stream);

    questions.sort((a, b) => {
      if (a.questionNumber !== undefined && b.questionNumber !== undefined) {
        return Number(a.questionNumber) - Number(b.questionNumber);
      }
      return new Date(a.createdAt || 0) - new Date(b.createdAt || 0);
    });

    return successResponse(res, 'Questions retrieved', questions);
  } catch (err) {
    next(err);
  }
}

/**
 * Bulk upload questions through CSV file
 */
async function bulkUploadCSV(req, res, next) {
  try {
    if (!req.file) {
      return errorResponse(res, 'CSV file is required', 400);
    }

    const { testId, examType } = req.body || {};
    const fileContent = fs.readFileSync(req.file.path, 'utf-8');
    const parsedRows = csvToJson(fileContent);

    if (parsedRows.length === 0) {
      return errorResponse(res, 'Uploaded CSV is empty or formatted incorrectly', 400);
    }

    let insertedCount = 0;
    parsedRows.forEach(row => {
      if (row.questionText && row.optionA && row.optionB && row.correctOption) {
        collections.questions.create(normalizeQuestionPayload({
          testId: testId || null,
          examType: examType || undefined,
          subject: row.subject || 'General',
          topic: row.topic || 'General',
          questionText: row.questionText,
          options: [row.optionA, row.optionB, row.optionC || '', row.optionD || ''].filter(Boolean),
          correctOption: isNaN(row.correctOption) ? (row.correctOption.toUpperCase().charCodeAt(0) - 65) : Number(row.correctOption),
          explanation: row.explanation || '',
          classLevel: row.classLevel || 'Class 11',
          stream: row.stream || 'NEET'
        }));
        insertedCount++;
      }
    });

    // Cleanup uploaded temp file
    fs.unlinkSync(req.file.path);

    return successResponse(res, `Successfully imported ${insertedCount} questions into question bank!`, { insertedCount });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createQuestion,
  updateQuestion,
  deleteQuestion,
  batchSavePaperQuestions,
  getQuestions,
  bulkUploadCSV
};
