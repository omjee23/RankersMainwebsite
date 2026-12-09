import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Save,
  Radio,
  EyeOff,
  ChevronLeft,
  ChevronRight,
  Edit3,
  BookOpen,
  ShieldCheck
} from 'lucide-react';
import { adminApi } from '../services/adminApi';
import {
  getClassesForBatch,
  getSubjectsForBatch,
  normalizeClassForBatch,
  normalizeSubjectForBatch
} from '../utils/batchOptions';

function createEmptyQuestionSlot(index, paper, subjects) {
  const defaultSubj = subjects[index % subjects.length] || subjects[0] || 'Physics';
  return {
    id: null,
    questionNumber: index + 1,
    subject: defaultSubj,
    section: 'Section A',
    questionType: 'MCQ',
    questionText: '',
    options: ['', '', '', ''],
    correctOption: 0,
    correctAnswer: 0,
    explanation: '',
    classLevel: paper?.targetClass || paper?.targetBatch || 'Class 11',
    stream: paper?.stream || 'IIT_JEE'
  };
}

function normalizeLoadedQuestion(q, idx, paper, subjects) {
  const qType = q.questionType || (Array.isArray(q.options) && q.options.length > 0 ? 'MCQ' : 'NUMERICAL');
  const opts =
    qType === 'NUMERICAL' || qType === 'NAT_RANGE'
      ? []
      : Array.isArray(q.options) && q.options.length >= 2
        ? q.options.map((o) => String(o || ''))
        : ['', '', '', ''];

  return {
    id: q.id || null,
    questionNumber: idx + 1,
    subject: subjects.includes(q.subject) ? q.subject : (subjects[idx % subjects.length] || subjects[0]),
    section: q.section || 'Section A',
    questionType: qType,
    questionText: q.questionText || '',
    options: opts,
    correctOption: q.correctOption !== undefined && q.correctOption !== null ? Number(q.correctOption) : 0,
    correctAnswer:
      q.correctAnswer !== undefined && q.correctAnswer !== null
        ? q.correctAnswer
        : q.correctOption !== undefined
          ? Number(q.correctOption)
          : 0,
    rangeMin: q.rangeMin ?? '',
    rangeMax: q.rangeMax ?? '',
    explanation: q.explanation || '',
    classLevel: q.classLevel || paper?.targetClass || paper?.targetBatch || 'Class 11',
    stream: q.stream || paper?.stream || 'IIT_JEE'
  };
}

function isQuestionComplete(q) {
  if (!q || !String(q.questionText || '').trim()) return false;
  if (q.questionType === 'NUMERICAL' || q.questionType === 'NAT_RANGE') {
    const hasExact = q.correctAnswer !== undefined && q.correctAnswer !== null && String(q.correctAnswer).trim() !== '';
    const hasRange = q.rangeMin !== '' && q.rangeMin !== null && q.rangeMax !== '' && q.rangeMax !== null;
    return hasExact || hasRange;
  }
  const cleanOpts = (q.options || []).map((o) => String(o || '').trim()).filter(Boolean);
  if (cleanOpts.length < 2) return false;
  if (q.questionType === 'MULTI_CORRECT') {
    const arr = Array.isArray(q.correctAnswer) ? q.correctAnswer : [];
    return arr.length > 0;
  }
  return Number(q.correctOption) >= 0 && Number(q.correctOption) < (q.options || []).length && Boolean(String(q.options[Number(q.correctOption)] || '').trim());
}

export default function ExamPaperQuestionsModal({
  isOpen,
  examCategory = 'RSAT',
  paper,
  onClose,
  onPaperUpdated
}) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [togglingLive, setTogglingLive] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);
  const [paperMeta, setPaperMeta] = useState(null);
  const [editingMeta, setEditingMeta] = useState(false);

  const [slots, setSlots] = useState([]);
  const [activeIdx, setActiveIdx] = useState(0);

  const activeStream = (paperMeta?.stream || paper?.stream || 'IIT_JEE') === 'ALL'
    ? 'IIT_JEE'
    : (paperMeta?.stream || paper?.stream || 'IIT_JEE');
  const subjects = useMemo(() => getSubjectsForBatch(activeStream), [activeStream]);

  useEffect(() => {
    if (!isOpen || !paper?.id) return;
    let mounted = true;

    const load = async () => {
      setLoading(true);
      setStatusMsg(null);
      setEditingMeta(false);
      const initialStream = paper.stream && paper.stream !== 'ALL' ? paper.stream : 'IIT_JEE';
      const initialSubjects = getSubjectsForBatch(initialStream);
      const targetCount = Math.max(Number(paper.totalQuestions) || 30, 1);

      setPaperMeta({
        title: paper.title || '',
        stream: initialStream,
        targetClass: normalizeClassForBatch(initialStream, paper.targetClass || paper.targetBatch || 'Class 11'),
        durationMinutes: paper.durationMinutes || 45,
        totalMarks: paper.totalMarks || 120,
        totalQuestions: paper.totalQuestions || 30,
        active: Boolean(paper.active)
      });

      // Immediately prepare slots so editor is ready even before network completes
      const emptyInit = Array.from({ length: targetCount }, (_, i) =>
        createEmptyQuestionSlot(i, paper, initialSubjects)
      );
      setSlots(emptyInit);
      setActiveIdx(0);

      try {
        const res = await adminApi.getPaperQuestions(paper.id);
        if (!mounted) return;

        const loaded = Array.isArray(res?.data) ? res.data : [];
        if (loaded.length > 0) {
          const finalCount = Math.max(targetCount, loaded.length);
          const nextSlots = [];
          for (let i = 0; i < finalCount; i += 1) {
            if (loaded[i]) {
              nextSlots.push(normalizeLoadedQuestion(loaded[i], i, paper, initialSubjects));
            } else {
              nextSlots.push(createEmptyQuestionSlot(i, paper, initialSubjects));
            }
          }
          setSlots(nextSlots);
        }
      } catch (err) {
        if (mounted) {
          setStatusMsg({ type: 'error', text: err?.message || 'Could not load existing questions.' });
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };

    load();
    return () => {
      mounted = false;
    };
  }, [isOpen, paper?.id]);

  const filledCount = useMemo(() => slots.filter((q) => String(q.questionText || '').trim()).length, [slots]);
  const completeCount = useMemo(() => slots.filter(isQuestionComplete).length, [slots]);
  const currentQ = slots[activeIdx] || createEmptyQuestionSlot(activeIdx, paper, subjects);

  if (!isOpen || !paper) return null;

  const updateCurrentQuestion = (patch) => {
    setSlots((prev) =>
      prev.map((q, idx) => (idx === activeIdx ? { ...q, ...patch } : q))
    );
  };

  const handleOptionTextChange = (optIdx, text) => {
    const nextOptions = [...(currentQ.options || [])];
    nextOptions[optIdx] = text;
    updateCurrentQuestion({ options: nextOptions });
  };

  const handleAddOption = () => {
    const currentOpts = currentQ.options || [];
    if (currentOpts.length >= 6) return;
    updateCurrentQuestion({ options: [...currentOpts, ''] });
  };

  const handleRemoveOption = (optIdx) => {
    const currentOpts = currentQ.options || [];
    if (currentOpts.length <= 2) return;
    const nextOptions = currentOpts.filter((_, i) => i !== optIdx);

    let nextCorrectOption = Number(currentQ.correctOption) || 0;
    if (optIdx === nextCorrectOption) nextCorrectOption = 0;
    else if (optIdx < nextCorrectOption) nextCorrectOption -= 1;

    let nextCorrectAnswer = currentQ.correctAnswer;
    if (currentQ.questionType === 'MULTI_CORRECT') {
      const arr = Array.isArray(currentQ.correctAnswer) ? currentQ.correctAnswer : [];
      nextCorrectAnswer = arr
        .filter((i) => i !== optIdx)
        .map((i) => (i > optIdx ? i - 1 : i));
    } else {
      nextCorrectAnswer = nextCorrectOption;
    }

    updateCurrentQuestion({
      options: nextOptions,
      correctOption: nextCorrectOption,
      correctAnswer: nextCorrectAnswer
    });
  };

  const handleSelectCorrectOption = (optIdx) => {
    if (currentQ.questionType === 'MULTI_CORRECT') {
      const prevArr = Array.isArray(currentQ.correctAnswer) ? currentQ.correctAnswer.map(Number) : [];
      const exists = prevArr.includes(optIdx);
      const nextArr = exists ? prevArr.filter((i) => i !== optIdx) : [...prevArr, optIdx].sort();
      updateCurrentQuestion({
        correctOption: nextArr[0] ?? 0,
        correctAnswer: nextArr
      });
    } else {
      updateCurrentQuestion({
        correctOption: optIdx,
        correctAnswer: optIdx
      });
    }
  };

  const handleQuestionTypeChange = (nextType) => {
    if (nextType === 'NUMERICAL' || nextType === 'NAT_RANGE') {
      updateCurrentQuestion({
        questionType: nextType,
        options: [],
        correctAnswer: ''
      });
    } else {
      const opts = Array.isArray(currentQ.options) && currentQ.options.length >= 2 ? currentQ.options : ['', '', '', ''];
      updateCurrentQuestion({
        questionType: nextType,
        options: opts,
        correctOption: 0,
        correctAnswer: nextType === 'MULTI_CORRECT' ? [0] : 0
      });
    }
  };

  const handleAddExtraSlot = () => {
    setSlots((prev) => {
      const next = [...prev, createEmptyQuestionSlot(prev.length, paper, subjects)];
      setActiveIdx(next.length - 1);
      return next;
    });
  };

  const handleDeleteCurrentQuestion = async () => {
    if (!window.confirm(`Remove Question ${activeIdx + 1} from this paper?`)) return;
    if (currentQ.id) {
      setSaving(true);
      const res = await adminApi.deleteQuestion(currentQ.id);
      setSaving(false);
      if (!res?.success) {
        setStatusMsg({ type: 'error', text: res?.message || 'Failed to delete question.' });
        return;
      }
    }

    setSlots((prev) => {
      const filtered = prev.filter((_, idx) => idx !== activeIdx);
      const safeList = filtered.length > 0 ? filtered : [createEmptyQuestionSlot(0, paper, subjects)];
      const nextIdx = Math.min(activeIdx, safeList.length - 1);
      setActiveIdx(nextIdx);
      return safeList.map((item, i) => ({ ...item, questionNumber: i + 1 }));
    });
    setStatusMsg({ type: 'success', text: `Question ${activeIdx + 1} removed cleanly.` });
    onPaperUpdated?.();
  };

  const handleSaveMeta = async (e) => {
    e.preventDefault();
    if (!paperMeta?.title?.trim()) return;
    setSaving(true);
    setStatusMsg(null);

    const payload = {
      title: paperMeta.title.trim(),
      stream: paperMeta.stream,
      targetClass: paperMeta.targetClass,
      durationMinutes: Number(paperMeta.durationMinutes) || 45,
      totalMarks: Number(paperMeta.totalMarks) || 120,
      totalQuestions: Math.max(1, Number(paperMeta.totalQuestions) || 30)
    };

    const res =
      examCategory === 'RANKEX'
        ? await adminApi.updateRankXPaper(paper.id, payload)
        : await adminApi.updateRSATPaper(paper.id, payload);

    setSaving(false);
    if (!res?.success) {
      setStatusMsg({ type: 'error', text: res?.message || 'Could not update paper settings.' });
      return;
    }

    const updatedSubjects = getSubjectsForBatch(payload.stream);
    setSlots((prev) => {
      const aligned = prev.map((q, i) => ({
        ...q,
        stream: payload.stream,
        subject: normalizeSubjectForBatch(payload.stream, q.subject) || updatedSubjects[i % updatedSubjects.length]
      }));
      if (payload.totalQuestions > aligned.length) {
        for (let i = aligned.length; i < payload.totalQuestions; i += 1) {
          aligned.push(createEmptyQuestionSlot(i, { ...paper, ...payload }, updatedSubjects));
        }
      }
      return aligned;
    });

    setEditingMeta(false);
    setStatusMsg({ type: 'success', text: 'Paper settings updated! Subjects aligned to selected stream.' });
    onPaperUpdated?.();
  };

  const handleSaveQuestions = async ({ advanceToNext = false, closeAfterSave = false } = {}) => {
    const nonEmptyQuestions = slots.filter((q) => String(q.questionText || '').trim());
    if (nonEmptyQuestions.length === 0) {
      setStatusMsg({ type: 'error', text: 'Kam se kam 1 question likh kar save karein.' });
      return false;
    }

    for (let i = 0; i < slots.length; i += 1) {
      const q = slots[i];
      if (!String(q.questionText || '').trim()) continue;
      if (q.questionType === 'MCQ' || q.questionType === 'MULTI_CORRECT') {
        const filledOpts = (q.options || []).map((o) => String(o || '').trim()).filter(Boolean);
        if (filledOpts.length < 2) {
          setActiveIdx(i);
          setStatusMsg({ type: 'error', text: `Q${i + 1}: Kam se kam 2 options fill karna zaroori hai.` });
          return false;
        }
      }
    }

    setSaving(true);
    setStatusMsg(null);
    const res = await adminApi.batchSavePaperQuestions(paper.id, nonEmptyQuestions);
    setSaving(false);

    if (!res?.success) {
      setStatusMsg({ type: 'error', text: res?.message || 'Questions save karne me error aaya.' });
      return false;
    }

    const savedList = Array.isArray(res?.data?.questions) ? res.data.questions : [];
    const targetCount = Math.max(Number(paperMeta?.totalQuestions || paper.totalQuestions) || 30, savedList.length, slots.length);
    const syncedSlots = [];
    for (let i = 0; i < targetCount; i += 1) {
      if (savedList[i]) {
        syncedSlots.push(normalizeLoadedQuestion(savedList[i], i, paper, subjects));
      } else {
        syncedSlots.push(createEmptyQuestionSlot(i, paper, subjects));
      }
    }
    setSlots(syncedSlots);

    onPaperUpdated?.();
    if (closeAfterSave) {
      onClose?.();
      return true;
    }

    if (advanceToNext && activeIdx < syncedSlots.length - 1) {
      setActiveIdx(activeIdx + 1);
    }

    setStatusMsg({
      type: 'success',
      text: `${savedList.length} CBT questions & hidden answer key backend me safely save ho gaye!`
    });
    return true;
  };

  const handleToggleLive = async () => {
    const nextLive = !paperMeta?.active;
    if (nextLive) {
      const savedOk = await handleSaveQuestions({ advanceToNext: false });
      if (!savedOk) return;
    }

    setTogglingLive(true);
    const res =
      examCategory === 'RANKEX'
        ? await adminApi.setActiveRankXPaper(paper.id, nextLive)
        : await adminApi.setActiveRSATPaper(paper.id, nextLive);
    setTogglingLive(false);

    if (!res?.success) {
      setStatusMsg({ type: 'error', text: res?.message || 'Could not update live status.' });
      return;
    }

    setPaperMeta((prev) => ({ ...prev, active: nextLive }));
    setStatusMsg({
      type: 'success',
      text: nextLive
        ? 'Paper ab LIVE hai — Students ab apne portal par ye exam de sakte hain!'
        : 'Paper ab Draft/Hidden mode me hai — Students ko portal par nahi dikhega.'
    });
    onPaperUpdated?.();
  };

  return (
    <div className="fixed inset-0 z-[70] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto animate-in fade-in">
      <div className="bg-white rounded-3xl max-w-6xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[94vh] h-[94vh] sm:h-auto">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#08122b] via-brand-navy to-[#132963] px-5 py-4 text-white flex items-center justify-between gap-4 border-b border-brand-yellow/30 flex-shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full bg-brand-yellow text-brand-navy text-[10px] font-black uppercase tracking-wider">
                {examCategory} CBT Question Builder
              </span>
              {paperMeta?.active ? (
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-[10px] font-black uppercase inline-flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Live on Student Portal
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full bg-white/10 border border-white/20 text-amber-200 text-[10px] font-bold uppercase">
                  Draft (Hidden from Students)
                </span>
              )}
            </div>
            <h3 className="text-base sm:text-lg font-black text-white truncate mt-1">
              {paperMeta?.title || paper.title}
            </h3>
            <p className="text-[11px] text-slate-300">
              {filledCount} / {paperMeta?.totalQuestions || slots.length} Questions Uploaded &bull;{' '}
              {paperMeta?.totalMarks || paper.totalMarks} Marks &bull; {paperMeta?.durationMinutes || paper.durationMinutes} Mins &bull;{' '}
              Correct Answer Key stays strictly on Backend
            </p>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1 transition cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
            <button
              type="button"
              onClick={() => setEditingMeta(!editingMeta)}
              className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Edit Paper Info</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
              aria-label="Close builder"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Inline Edit Paper Metadata Panel */}
        {editingMeta && paperMeta && (
          <form onSubmit={handleSaveMeta} className="bg-slate-50 border-b border-slate-200 px-5 py-4 grid grid-cols-2 sm:grid-cols-7 gap-3 text-xs items-end">
            <div className="col-span-2">
              <label className="block font-bold text-slate-700 mb-1">Paper Title</label>
              <input
                type="text"
                required
                value={paperMeta.title}
                onChange={(e) => setPaperMeta({ ...paperMeta, title: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Stream</label>
              <select
                value={paperMeta.stream}
                onChange={(e) => {
                  const nextStream = e.target.value;
                  setPaperMeta({
                    ...paperMeta,
                    stream: nextStream,
                    targetClass: normalizeClassForBatch(nextStream, paperMeta.targetClass)
                  });
                }}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white font-bold"
              >
                <option value="IIT_JEE">IIT-JEE (11th / 12th &bull; PCM)</option>
                <option value="NEET">NEET (11th / 12th &bull; PCB)</option>
                <option value="FOUNDATION">Foundation (9th &amp; 10th)</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Class</label>
              <select
                value={paperMeta.targetClass}
                onChange={(e) => setPaperMeta({ ...paperMeta, targetClass: e.target.value })}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white font-bold"
              >
                {getClassesForBatch(paperMeta.stream).map((cls) => (
                  <option key={cls.value} value={cls.value}>{cls.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Questions</label>
              <input
                type="number"
                min="1"
                max="180"
                value={paperMeta.totalQuestions}
                onChange={(e) => setPaperMeta({ ...paperMeta, totalQuestions: Number(e.target.value) })}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white font-bold"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Total Marks</label>
              <input
                type="number"
                min="1"
                max="1000"
                value={paperMeta.totalMarks}
                onChange={(e) => setPaperMeta({ ...paperMeta, totalMarks: Number(e.target.value) })}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white font-bold"
              />
            </div>
            <div className="flex items-center gap-2">
              <div className="flex-1">
                <label className="block font-bold text-slate-700 mb-1">Mins</label>
                <input
                  type="number"
                  min="5"
                  max="240"
                  value={paperMeta.durationMinutes}
                  onChange={(e) => setPaperMeta({ ...paperMeta, durationMinutes: Number(e.target.value) })}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white font-bold"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="px-3.5 py-2 rounded-xl bg-brand-navy text-brand-yellow font-black shadow-xs hover:opacity-90"
              >
                Update
              </button>
            </div>
          </form>
        )}

        {/* Status Alert */}
        {statusMsg && (
          <div
            className={`px-5 py-2.5 text-xs font-bold flex items-center justify-between gap-2 border-b ${
              statusMsg.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-rose-50 text-rose-800 border-rose-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {statusMsg.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              )}
              <span>{statusMsg.text}</span>
            </div>
            <button type="button" onClick={() => setStatusMsg(null)} className="text-[10px] underline">
              Dismiss
            </button>
          </div>
        )}

        {/* Main Workspace: CBT Question Palette + Editor */}
        {loading && slots.length === 0 ? (
          <div className="p-16 text-center text-slate-500 text-sm font-bold">
            Loading CBT Question Palette...
          </div>
        ) : (
          <div className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden grid grid-cols-1 lg:grid-cols-12">
            {/* Left Palette (Q1..Q30) */}
            <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 bg-slate-50/70 p-4 max-h-56 lg:max-h-none lg:min-h-0 overflow-y-auto space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-brand-navy" />
                  Question Slots ({completeCount}/{slots.length} Ready)
                </span>
                <button
                  type="button"
                  onClick={handleAddExtraSlot}
                  className="px-2.5 py-1 rounded-lg bg-brand-navy text-brand-yellow text-[11px] font-black flex items-center gap-1 hover:opacity-90"
                >
                  <Plus className="w-3 h-3" /> Add Q
                </button>
              </div>

              <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${slots.length ? Math.round((completeCount / slots.length) * 100) : 0}%` }}
                />
              </div>

              <div className="grid grid-cols-6 sm:grid-cols-8 lg:grid-cols-5 gap-1.5">
                {slots.map((q, idx) => {
                  const isActive = idx === activeIdx;
                  const ready = isQuestionComplete(q);
                  const hasDraft = Boolean(String(q.questionText || '').trim());

                  return (
                    <button
                      key={`slot-${idx}`}
                      type="button"
                      onClick={() => setActiveIdx(idx)}
                      className={`h-9 rounded-xl text-xs font-black transition flex items-center justify-center border ${
                        isActive
                          ? 'bg-brand-navy text-brand-yellow border-brand-navy ring-2 ring-brand-yellow shadow-sm'
                          : ready
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-300 hover:bg-emerald-200'
                            : hasDraft
                              ? 'bg-amber-100 text-amber-800 border-amber-300'
                              : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
                      }`}
                      title={`Question ${idx + 1}`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap gap-3 pt-2 text-[10px] font-bold text-slate-500 border-t border-slate-200">
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded bg-emerald-400 inline-block" /> Ready + Key Saved
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded bg-amber-300 inline-block" /> Incomplete
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded bg-white border border-slate-300 inline-block" /> Empty
                </span>
              </div>
            </div>

            {/* Right Active Question Editor */}
            <div className="lg:col-span-8 p-4 sm:p-6 lg:min-h-0 lg:overflow-y-auto space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 rounded-xl bg-brand-navy text-brand-yellow font-black text-xs">
                    Question #{activeIdx + 1}
                  </span>
                  <span className="text-[11px] font-bold text-slate-500">
                    {currentQ.id ? 'Saved in Paper' : 'New Question Slot'}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={activeIdx === 0}
                    onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
                    className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                    title="Previous Question"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={activeIdx >= slots.length - 1}
                    onClick={() => setActiveIdx((i) => Math.min(slots.length - 1, i + 1))}
                    className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                    title="Next Question"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleDeleteCurrentQuestion}
                    className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold border border-rose-200 flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Q{activeIdx + 1}</span>
                  </button>
                </div>
              </div>

              {/* Subject & Question Type */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-800 mb-1">Subject *</label>
                  <select
                    value={subjects.includes(currentQ.subject) ? currentQ.subject : subjects[0]}
                    onChange={(e) => updateCurrentQuestion({ subject: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-bold text-slate-800"
                  >
                    {subjects.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-800 mb-1">Question Type</label>
                  <select
                    value={currentQ.questionType}
                    onChange={(e) => handleQuestionTypeChange(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-bold text-slate-800"
                  >
                    <option value="MCQ">Single Choice MCQ (A / B / C / D)</option>
                    <option value="MULTI_CORRECT">Multi-Correct MCQ</option>
                    <option value="NUMERICAL">Numerical / Integer Type</option>
                  </select>
                </div>
              </div>

              {/* Question Text */}
              <div className="text-xs">
                <label className="block font-bold text-slate-800 mb-1">Question Statement *</label>
                <textarea
                  rows={3}
                  placeholder={`Write Question ${activeIdx + 1} text clearly for CBT portal...`}
                  value={currentQ.questionText}
                  onChange={(e) => updateCurrentQuestion({ questionText: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-medium text-slate-900 focus:ring-2 focus:ring-brand-yellow focus:outline-none"
                />
              </div>

              {/* Options + Correct Answer Key */}
              {currentQ.questionType === 'NUMERICAL' || currentQ.questionType === 'NAT_RANGE' ? (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="block font-bold text-slate-800 mb-1">Correct Numerical Answer *</label>
                    <input
                      type="number"
                      step="any"
                      placeholder="e.g. 42"
                      value={currentQ.correctAnswer ?? ''}
                      onChange={(e) => updateCurrentQuestion({ correctAnswer: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-emerald-300 bg-white font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">Range Min (Optional)</label>
                    <input
                      type="number"
                      step="any"
                      value={currentQ.rangeMin ?? ''}
                      onChange={(e) => updateCurrentQuestion({ rangeMin: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">Range Max (Optional)</label>
                    <input
                      type="number"
                      step="any"
                      value={currentQ.rangeMax ?? ''}
                      onChange={(e) => updateCurrentQuestion({ rangeMax: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-800">
                      Options &amp; Correct Answer Key{' '}
                      <span className="text-[11px] font-semibold text-emerald-700">
                        (Click Option Badge to set Correct Answer — Hidden from Students!)
                      </span>
                    </label>
                    {(currentQ.options || []).length < 6 && (
                      <button
                        type="button"
                        onClick={handleAddOption}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold flex items-center gap-1"
                      >
                        <Plus className="w-3 h-3" /> Add Option
                      </button>
                    )}
                  </div>

                  <div className="space-y-2">
                    {(currentQ.options || []).map((optText, optIdx) => {
                      const letter = String.fromCharCode(65 + optIdx);
                      const isCorrect =
                        currentQ.questionType === 'MULTI_CORRECT'
                          ? Array.isArray(currentQ.correctAnswer) && currentQ.correctAnswer.map(Number).includes(optIdx)
                          : Number(currentQ.correctOption) === optIdx;

                      return (
                        <div
                          key={`opt-${optIdx}`}
                          className={`flex items-center gap-2 p-2 rounded-xl border transition ${
                            isCorrect ? 'bg-emerald-50/70 border-emerald-300' : 'bg-white border-slate-200'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleSelectCorrectOption(optIdx)}
                            className={`px-3 py-2 rounded-lg text-xs font-black flex items-center gap-1 shrink-0 transition cursor-pointer ${
                              isCorrect
                                ? 'bg-emerald-600 text-white shadow-xs'
                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                            }`}
                            title="Mark as Correct Answer Key"
                          >
                            <span>{letter}</span>
                            {isCorrect && <CheckCircle2 className="w-3.5 h-3.5" />}
                          </button>

                          <input
                            type="text"
                            placeholder={`Enter Option ${letter}...`}
                            value={optText}
                            onChange={(e) => handleOptionTextChange(optIdx, e.target.value)}
                            className="flex-1 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-brand-yellow"
                          />

                          {(currentQ.options || []).length > 2 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveOption(optIdx)}
                              className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                              title={`Remove Option ${letter}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Explanation / Solution */}
              <div className="text-xs">
                <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Solution / Explanation (Shown Only After Submission)</span>
                </label>
                <textarea
                  rows={2}
                  placeholder="Optional step-by-step answer explanation saved securely in backend..."
                  value={currentQ.explanation}
                  onChange={(e) => updateCurrentQuestion({ explanation: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-brand-yellow"
                />
              </div>
            </div>
          </div>
        )}

        {/* Footer Controls */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 flex-shrink-0">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Back to Papers</span>
            </button>

            <button
              type="button"
              disabled={togglingLive || saving}
              onClick={handleToggleLive}
              className={`px-4 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-sm transition cursor-pointer disabled:opacity-50 ${
                paperMeta?.active
                  ? 'bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300'
                  : 'bg-emerald-600 hover:bg-emerald-700 text-white'
              }`}
            >
              {paperMeta?.active ? (
                <>
                  <EyeOff className="w-4 h-4" />
                  <span>{togglingLive ? 'Updating...' : 'Take Offline (Hide)'}</span>
                </>
              ) : (
                <>
                  <Radio className="w-4 h-4" />
                  <span>{togglingLive ? 'Publishing...' : 'Make Live on Student Portal'}</span>
                </>
              )}
            </button>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSaveQuestions({ advanceToNext: true, closeAfterSave: false })}
              className="px-4 py-2.5 rounded-xl bg-brand-navy hover:bg-[#081533] text-brand-yellow font-black text-xs shadow-sm transition flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : activeIdx < slots.length - 1 ? `Save & Next Q${activeIdx + 2}` : 'Save Questions'}</span>
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => handleSaveQuestions({ advanceToNext: false, closeAfterSave: true })}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow-sm transition disabled:opacity-50 cursor-pointer"
            >
              Save Paper &amp; Back ({filledCount})
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
