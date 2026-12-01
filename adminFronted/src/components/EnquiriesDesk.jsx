import React, { useEffect, useMemo, useState } from 'react';
import {
  PhoneCall,
  MessageCircle,
  Search,
  RefreshCw,
  Trash2,
  CheckCircle2,
  Clock,
  Sparkles,
  UserCheck
} from 'lucide-react';
import { adminApi } from '../services/adminApi';

const STATUS_BADGE = {
  NEW: 'bg-amber-50 text-amber-700 border-amber-200',
  CALLED: 'bg-blue-50 text-blue-700 border-blue-200',
  CONVERTED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CLOSED: 'bg-slate-100 text-slate-600 border-slate-200'
};

export default function EnquiriesDesk() {
  const [enquiries, setEnquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [busyId, setBusyId] = useState('');
  const [bannerMsg, setBannerMsg] = useState(null);

  const loadEnquiries = async () => {
    setLoading(true);
    const res = await adminApi.getEnquiries();
    if (res?.success && Array.isArray(res.data)) {
      setEnquiries(res.data);
    } else {
      setBannerMsg({ type: 'error', text: res?.message || 'Failed to load callback enquiries.' });
    }
    setLoading(false);
  };

  useEffect(() => {
    loadEnquiries();
  }, []);

  const handleStatusChange = async (id, nextStatus) => {
    setBusyId(id);
    const res = await adminApi.updateEnquiry(id, { status: nextStatus });
    if (res?.success) {
      setEnquiries((prev) =>
        prev.map((item) => (item.id === id ? { ...item, ...res.data, status: nextStatus } : item))
      );
      setBannerMsg({ type: 'success', text: `Enquiry marked as ${nextStatus}.` });
    } else {
      setBannerMsg({ type: 'error', text: res?.message || 'Could not update status.' });
    }
    setBusyId('');
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Delete callback enquiry from "${name}"?`)) return;
    setBusyId(id);
    const res = await adminApi.deleteEnquiry(id);
    if (res?.success) {
      setEnquiries((prev) => prev.filter((item) => item.id !== id));
      setBannerMsg({ type: 'success', text: 'Enquiry deleted.' });
    } else {
      setBannerMsg({ type: 'error', text: res?.message || 'Could not delete enquiry.' });
    }
    setBusyId('');
  };

  const stats = useMemo(() => {
    return {
      total: enquiries.length,
      newCount: enquiries.filter((e) => (e.status || 'NEW') === 'NEW').length,
      called: enquiries.filter((e) => e.status === 'CALLED').length,
      converted: enquiries.filter((e) => e.status === 'CONVERTED').length
    };
  }, [enquiries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enquiries.filter((item) => {
      const status = (item.status || 'NEW').toUpperCase();
      if (statusFilter !== 'ALL' && status !== statusFilter) return false;
      if (!q) return true;
      return (
        (item.name || item.studentName || '').toLowerCase().includes(q) ||
        (item.mobile || item.phone || '').toLowerCase().includes(q) ||
        (item.targetStream || item.targetCourse || '').toLowerCase().includes(q) ||
        (item.message || item.currentClass || '').toLowerCase().includes(q)
      );
    });
  }, [enquiries, search, statusFilter]);

  return (
    <div className="mt-8 space-y-6 animate-in fade-in">
      <div className="bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-brand-navy bg-brand-yellow/25 px-3 py-1 rounded-full mb-2">
            <PhoneCall className="w-3.5 h-3.5" /> Admission Leads Desk
          </span>
          <h3 className="text-2xl font-extrabold text-brand-navy">Website Callback Enquiries</h3>
          <p className="text-xs text-slate-500 mt-1">
            Requests submitted from the main website &ldquo;Request Admission Callback&rdquo; form appear here in real time.
          </p>
        </div>
        <button
          onClick={loadEnquiries}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-brand-navy font-bold text-xs transition-all cursor-pointer self-start md:self-auto"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh Leads
        </button>
      </div>

      {bannerMsg && (
        <div
          className={`px-4 py-3 rounded-2xl border text-xs font-bold flex items-center justify-between ${
            bannerMsg.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          <span>{bannerMsg.text}</span>
          <button
            onClick={() => setBannerMsg(null)}
            className="text-[11px] underline ml-4 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Summary Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Leads</p>
          <p className="text-2xl font-black text-brand-navy mt-1">{stats.total}</p>
        </div>
        <div className="bg-amber-50/70 rounded-2xl p-5 border border-amber-100 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5" /> New / Pending
          </p>
          <p className="text-2xl font-black text-amber-800 mt-1">{stats.newCount}</p>
        </div>
        <div className="bg-blue-50/70 rounded-2xl p-5 border border-blue-100 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-blue-700 flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" /> Called Back
          </p>
          <p className="text-2xl font-black text-blue-800 mt-1">{stats.called}</p>
        </div>
        <div className="bg-emerald-50/70 rounded-2xl p-5 border border-emerald-100 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1">
            <UserCheck className="w-3.5 h-3.5" /> Converted
          </p>
          <p className="text-2xl font-black text-emerald-800 mt-1">{stats.converted}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-sm flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by student name, phone, class, or course..."
            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:border-brand-navy"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {['ALL', 'NEW', 'CALLED', 'CONVERTED', 'CLOSED'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                statusFilter === st
                  ? 'bg-brand-navy text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Enquiries Table / Cards */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-sm text-slate-500 font-semibold">
            Loading website callback requests...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <PhoneCall className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <p className="text-sm font-bold text-slate-600">No enquiries match your filter.</p>
            <p className="text-xs text-slate-400 mt-1">
              Leads submitted from the public website contact form will show up here automatically.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-100 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-5">Student &amp; Phone</th>
                  <th className="py-3.5 px-4">Class &amp; Target Course</th>
                  <th className="py-3.5 px-4">Submitted</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((item) => {
                  const status = (item.status || 'NEW').toUpperCase();
                  const displayName = item.name || item.studentName || 'Unnamed Lead';
                  const displayPhone = item.mobile || item.phone || '';
                  const displayStream = item.targetStream || item.targetCourse || 'General Enquiry';
                  const displayMessage = item.message || item.currentClass || '';
                  const cleanPhone = String(displayPhone).replace(/\D/g, '');
                  const waPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
                  const waText = encodeURIComponent(
                    `Hello ${displayName}, thank you for contacting Ranker's Path! Regarding your ${displayStream} enquiry...`
                  );
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-4 px-5">
                        <p className="font-extrabold text-brand-navy">{displayName}</p>
                        <p className="text-xs text-slate-500 font-mono mt-0.5">+91 {displayPhone}</p>
                      </td>
                      <td className="py-4 px-4 max-w-xs">
                        <p className="font-bold text-slate-800">{displayStream}</p>
                        {displayMessage && (
                          <p className="text-xs text-slate-500 truncate" title={displayMessage}>
                            {displayMessage}
                          </p>
                        )}
                      </td>
                      <td className="py-4 px-4 text-xs text-slate-500">
                        {item.createdAt ? new Date(item.createdAt).toLocaleString('en-IN') : '—'}
                      </td>
                      <td className="py-4 px-4">
                        <select
                          value={status}
                          disabled={busyId === item.id}
                          onChange={(e) => handleStatusChange(item.id, e.target.value)}
                          className={`text-xs font-extrabold px-3 py-1.5 rounded-xl border outline-none cursor-pointer ${
                            STATUS_BADGE[status] || STATUS_BADGE.NEW
                          }`}
                        >
                          <option value="NEW">NEW</option>
                          <option value="CALLED">CALLED</option>
                          <option value="CONVERTED">CONVERTED</option>
                          <option value="CLOSED">CLOSED</option>
                        </select>
                      </td>
                      <td className="py-4 px-5">
                        <div className="flex items-center justify-end gap-2">
                          {displayPhone && (
                            <a
                              href={`tel:+91${cleanPhone.slice(-10)}`}
                              title="Call Student"
                              className="p-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 transition-colors"
                            >
                              <PhoneCall className="w-4 h-4" />
                            </a>
                          )}
                          {waPhone && (
                            <a
                              href={`https://wa.me/${waPhone}?text=${waText}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="WhatsApp Follow-up"
                              className="p-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 transition-colors"
                            >
                              <MessageCircle className="w-4 h-4" />
                            </a>
                          )}
                          {status === 'NEW' && (
                            <button
                              onClick={() => handleStatusChange(item.id, 'CALLED')}
                              disabled={busyId === item.id}
                              title="Mark as Called"
                              className="p-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-700 transition-colors cursor-pointer"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            onClick={() => handleDelete(item.id, displayName)}
                            disabled={busyId === item.id}
                            title="Delete Enquiry"
                            className="p-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
