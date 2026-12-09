import React from 'react';
import {
  FileText,
  Plus,
  Edit3,
  Radio,
  EyeOff,
  Trash2,
  CheckCircle2,
  Clock,
  Layers
} from 'lucide-react';

export default function ExamPapersSection({
  examCategory = 'RSAT',
  papers = [],
  onOpenCreate,
  onOpenQuestions,
  onToggleLive,
  onDeletePaper
}) {
  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
      <div className="px-5 py-4 bg-slate-50/80 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-brand-navy text-brand-yellow">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-black text-base text-slate-900">
              {examCategory} Exam Papers &amp; CBT Question Bank ({papers.length})
            </h3>
            <p className="text-[11px] text-slate-500">
              Paper design karein, questions + answer key upload/edit karein — aur jab ready ho tab <strong>Go Live</strong> click karke student portal par publish karein.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenCreate}
          className="px-4 py-2 rounded-xl bg-brand-navy hover:bg-[#081533] text-brand-yellow font-black text-xs uppercase tracking-wider shadow-xs transition flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>New {examCategory} Paper</span>
        </button>
      </div>

      {papers.length === 0 ? (
        <div className="p-8 text-center space-y-2">
          <Layers className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm font-bold text-slate-700">No {examCategory} papers designed yet.</p>
          <p className="text-xs text-slate-500">
            Click &ldquo;New {examCategory} Paper&rdquo; to design a paper and upload CBT questions.
          </p>
        </div>
      ) : (
        <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-2 gap-4">
          {papers.map((paper) => {
            const uploaded = paper.uploadedQuestionsCount ?? 0;
            const target = paper.totalQuestions || 30;
            const pct = target > 0 ? Math.min(100, Math.round((uploaded / target) * 100)) : 0;

            return (
              <div
                key={paper.id}
                className={`p-4 rounded-2xl border transition flex flex-col justify-between gap-3.5 ${
                  paper.active
                    ? 'border-emerald-400 bg-emerald-50/30 ring-1 ring-emerald-200'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        {paper.active ? (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-600 text-white inline-flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                            Live on Student Portal
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-100 text-amber-800 border border-amber-200">
                            Draft &bull; Hidden from Students
                          </span>
                        )}
                        <span className="text-[10px] font-mono text-slate-400">{paper.id}</span>
                      </div>
                      <h4 className="font-black text-sm text-slate-900 mt-1 leading-snug">
                        {paper.title}
                      </h4>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-600">
                    <span>Stream: <strong>{paper.stream}</strong></span>
                    <span>&bull;</span>
                    <span>Class: <strong>{paper.targetClass || 'All'}</strong></span>
                    <span>&bull;</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3 text-slate-400" /> {paper.durationMinutes} Mins
                    </span>
                    <span>&bull;</span>
                    <span>{paper.totalMarks} Marks</span>
                  </div>

                  {/* Question Upload Progress */}
                  <div className="space-y-1 pt-1">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className={uploaded > 0 ? 'text-emerald-700 flex items-center gap-1' : 'text-amber-700'}>
                        {uploaded > 0 && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                        <span>
                          {uploaded} / {target} CBT Questions Uploaded
                        </span>
                      </span>
                      <span className="text-slate-500">{pct}%</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full transition-all ${uploaded > 0 ? 'bg-emerald-500' : 'bg-amber-400'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenQuestions(paper)}
                    className="px-3 py-1.5 rounded-xl bg-brand-navy hover:bg-[#081533] text-brand-yellow text-xs font-extrabold flex items-center gap-1.5 shadow-xs transition cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{uploaded > 0 ? 'Edit / Upload Questions' : `Upload ${target} Questions`}</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onToggleLive(paper)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1 transition cursor-pointer ${
                        paper.active
                          ? 'bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300'
                          : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                      }`}
                    >
                      {paper.active ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>Hide (Set Draft)</span>
                        </>
                      ) : (
                        <>
                          <Radio className="w-3.5 h-3.5" />
                          <span>Go Live</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeletePaper(paper)}
                      className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition cursor-pointer"
                      title="Delete Paper"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
