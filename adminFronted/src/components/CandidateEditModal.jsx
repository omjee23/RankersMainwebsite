import React, { useState, useEffect } from 'react';
import { X, Save, Loader2, CheckCircle2, Copy, Check } from 'lucide-react';
import { getClassesForBatch, normalizeClassForBatch } from '../utils/batchOptions';
import {
  ADMISSION_SOURCE_OPTIONS,
  copyTextToClipboard,
  formatCandidateForCopy,
} from '../utils/attributionUtils';

export default function CandidateEditModal({
  candidate,
  examType = 'RSAT',
  onClose,
  onSave,
}) {
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!candidate) {
      setForm(null);
      return;
    }
    const initialSource =
      candidate.enrollmentSource ||
      candidate.admissionSource ||
      (candidate.inRsat && candidate.inRankx ? 'BOTH' : examType);

    setForm({
      studentName: candidate.studentName || '',
      mobile: candidate.mobile || '',
      email: candidate.email || '',
      stream: candidate.stream || 'IIT/JEE',
      targetClass: candidate.targetClass || '',
      schoolName: candidate.schoolName || '',
      rollNumber: candidate.rollNumber || '',
      paymentStatus: candidate.paymentStatus || (Number(candidate.feePaid) > 0 ? 'PAID' : 'PENDING'),
      feePaid: candidate.feePaid ?? 0,
      scholarshipPercent: candidate.scholarshipPercent ?? '',
      examMode: candidate.examMode || 'OFFLINE',
      centreName: candidate.centreName || '',
      examDate: candidate.examDate || '',
      examTiming: candidate.examTiming || '',
      isEnrolled: Boolean(candidate.isEnrolled || candidate.enrolledInfo),
      admissionSource: initialSource,
      batchName: candidate.enrolledInfo?.batchName || candidate.batchName || '',
      admissionNo: candidate.enrolledInfo?.admissionNo || candidate.admissionNo || '',
      officeNotes: candidate.officeNotes || '',
    });
    setError('');
    setCopied(false);
  }, [candidate, examType]);

  if (!candidate || !form) return null;

  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const handleCopy = async () => {
    const previewRecord = {
      ...candidate,
      ...form,
      enrollmentSource: form.admissionSource,
    };
    const ok = await copyTextToClipboard(formatCandidateForCopy(previewRecord, examType));
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.studentName.trim()) {
      setError('Student Name is required.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const payload = {
        studentName: form.studentName.trim(),
        mobile: form.mobile.trim(),
        email: form.email.trim(),
        stream: form.stream,
        targetClass: form.targetClass.trim(),
        schoolName: form.schoolName.trim(),
        rollNumber: form.rollNumber.trim(),
        paymentStatus: form.paymentStatus,
        feePaid: Number(form.feePaid || 0),
        scholarshipPercent: form.scholarshipPercent === '' ? 0 : Number(form.scholarshipPercent),
        isEnrolled: Boolean(form.isEnrolled),
        admissionSource: form.isEnrolled ? form.admissionSource : '',
        batchName: form.batchName.trim(),
        admissionNo: form.admissionNo.trim(),
        officeNotes: form.officeNotes.trim(),
      };
      if (examType === 'RANKEX') {
        payload.examMode = form.examMode;
        payload.centreName = form.centreName.trim();
        payload.examDate = form.examDate.trim();
        payload.examTiming = form.examTiming.trim();
      }
      await onSave(candidate.id, payload);
    } catch (err) {
      setError(err?.message || 'Failed to update candidate');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-2xl w-full p-6 space-y-5 my-8">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-brand-navy text-brand-yellow text-[10px] font-black uppercase tracking-wider mb-1">
              {examType} Candidate Edit &amp; Admission Sync
            </span>
            <h3 className="text-lg font-black text-slate-900">
              {candidate.studentName}
            </h3>
            <p className="text-xs text-slate-500">
              Roll No: <span className="font-mono font-bold">{candidate.rollNumber || candidate.id}</span>
              {candidate.inRsat && candidate.inRankx && (
                <span className="ml-2 px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 text-[10px] font-black">
                  Registered in RSAT + RANKEX
                </span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 transition"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied!' : 'Copy Details'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Student Name</label>
              <input
                type="text"
                required
                value={form.studentName}
                onChange={(e) => setField('studentName', e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold focus:outline-none focus:ring-2 focus:ring-brand-yellow"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Mobile Number</label>
              <input
                type="text"
                value={form.mobile}
                onChange={(e) => setField('mobile', e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold focus:outline-none focus:ring-2 focus:ring-brand-yellow"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setField('email', e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold focus:outline-none focus:ring-2 focus:ring-brand-yellow"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Roll Number</label>
              <input
                type="text"
                value={form.rollNumber}
                onChange={(e) => setField('rollNumber', e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono font-bold focus:outline-none focus:ring-2 focus:ring-brand-yellow"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Stream</label>
              <select
                value={form.stream}
                onChange={(e) => {
                  const nextStream = e.target.value;
                  setForm((prev) => ({
                    ...prev,
                    stream: nextStream,
                    targetClass: normalizeClassForBatch(nextStream, prev.targetClass)
                  }));
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold bg-white focus:outline-none focus:ring-2 focus:ring-brand-yellow"
              >
                <option value="IIT_JEE">IIT-JEE</option>
                <option value="NEET">NEET</option>
                <option value="FOUNDATION">Foundation (9th &amp; 10th)</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Target Class</label>
              <select
                value={form.targetClass}
                onChange={(e) => setField('targetClass', e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold bg-white focus:outline-none focus:ring-2 focus:ring-brand-yellow"
              >
                {getClassesForBatch(form.stream).map((cls) => (
                  <option key={cls.value} value={cls.value}>{cls.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">School Name</label>
              <input
                type="text"
                value={form.schoolName}
                onChange={(e) => setField('schoolName', e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold focus:outline-none focus:ring-2 focus:ring-brand-yellow"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Fee Status</label>
                <select
                  value={form.paymentStatus}
                  onChange={(e) => setField('paymentStatus', e.target.value)}
                  className="w-full px-2 py-2 rounded-xl border border-slate-200 font-bold bg-white focus:outline-none"
                >
                  <option value="PAID">PAID</option>
                  <option value="PENDING">PENDING</option>
                  <option value="FREE">FREE</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Fee Paid</label>
                <input
                  type="number"
                  min="0"
                  value={form.feePaid}
                  onChange={(e) => setField('feePaid', e.target.value)}
                  className="w-full px-2 py-2 rounded-xl border border-slate-200 font-semibold focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Schol. %</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={form.scholarshipPercent}
                  onChange={(e) => setField('scholarshipPercent', e.target.value)}
                  className="w-full px-2 py-2 rounded-xl border border-slate-200 font-semibold focus:outline-none"
                />
              </div>
            </div>
          </div>

          {examType === 'RANKEX' && (
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-1">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Exam Mode</label>
                <select
                  value={form.examMode}
                  onChange={(e) => setField('examMode', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold bg-white"
                >
                  <option value="OFFLINE">OFFLINE</option>
                  <option value="ONLINE">ONLINE</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Centre Name</label>
                <input
                  type="text"
                  value={form.centreName}
                  onChange={(e) => setField('centreName', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Exam Date</label>
                <input
                  type="text"
                  value={form.examDate}
                  onChange={(e) => setField('examDate', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Exam Timing</label>
                <input
                  type="text"
                  value={form.examTiming}
                  onChange={(e) => setField('examTiming', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold"
                />
              </div>
            </div>
          )}

          {/* Admission Enrollment & Source Attribution Block */}
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-2 font-black text-emerald-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isEnrolled}
                  onChange={(e) => setField('isEnrolled', e.target.checked)}
                  className="w-4 h-4 rounded accent-emerald-600"
                />
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Student Enrolled in Admission</span>
              </label>
              <span className="text-[11px] font-semibold text-emerald-700">
                Cross-syncs across RSAT, RANKEX &amp; Admissions
              </span>
            </div>

            {form.isEnrolled && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-emerald-900 mb-1">Admission Source</label>
                  <select
                    value={form.admissionSource}
                    onChange={(e) => setField('admissionSource', e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-emerald-200 bg-white font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {ADMISSION_SOURCE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-emerald-900 mb-1">Batch Name</label>
                  <input
                    type="text"
                    value={form.batchName}
                    onChange={(e) => setField('batchName', e.target.value)}
                    placeholder="e.g. Arjuna JEE 2027"
                    className="w-full px-3 py-2 rounded-xl border border-emerald-200 bg-white font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-emerald-900 mb-1">Admission No</label>
                  <input
                    type="text"
                    value={form.admissionNo}
                    onChange={(e) => setField('admissionNo', e.target.value)}
                    placeholder="Optional admission no"
                    className="w-full px-3 py-2 rounded-xl border border-emerald-200 bg-white font-semibold"
                  />
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Office Notes</label>
            <textarea
              rows={2}
              value={form.officeNotes}
              onChange={(e) => setField('officeNotes', e.target.value)}
              placeholder="Counsellor remarks, follow-up date, or concession details..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 font-medium focus:outline-none focus:ring-2 focus:ring-brand-yellow"
            />
          </div>

          {error && (
            <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 font-bold">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-brand-navy hover:bg-[#081533] text-brand-yellow font-black flex items-center gap-2 shadow-sm disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>{saving ? 'Updating...' : 'Save Changes'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
