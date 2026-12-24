import React, { useEffect, useMemo, useState } from 'react';
import {
  QrCode,
  Download,
  Copy,
  Check,
  Trash2,
  Plus,
  ExternalLink,
  Printer,
  Sparkles,
  FileCode2,
  Image as ImageIcon,
  Globe,
  Award,
  Zap,
  GraduationCap,
  BookOpen,
  Link2
} from 'lucide-react';
import { adminApi, PUBLIC_PORTAL_URL } from '../services/adminApi';

const QR_PRESETS = [
  {
    id: 'WEBSITE',
    label: 'Main Website',
    desc: 'Direct homepage for coaching pamphlets & hoardings',
    path: '/',
    defaultCaption: 'Scan to Visit Rankers Path Official Website',
    icon: Globe
  },
  {
    id: 'RSAT',
    label: 'RSAT Scholarship',
    desc: 'Opens RSAT Registration & Scholarship Test directly',
    path: '/?open=rsat',
    defaultCaption: 'Scan to Register for RSAT Scholarship (Up to 100% Waiver)',
    icon: Award
  },
  {
    id: 'RANKEX',
    label: 'RANKEX Portal',
    desc: 'Opens RANKEX All-India Talent Exam Registration',
    path: '/?open=rankex',
    defaultCaption: 'Scan to Apply for RANKEX Talent Search Exam',
    icon: Zap
  },
  {
    id: 'ADMISSION',
    label: 'Admission Form',
    desc: 'Opens Dedicated Online Admission Page directly',
    path: '/admissions?open=admission',
    defaultCaption: 'Scan for Direct Online Admission Form (IIT-JEE / NEET / Foundation)',
    icon: GraduationCap
  },
  {
    id: 'TEST_SERIES',
    label: 'Test Series',
    desc: 'Opens IIT-JEE / NEET Test Series Page directly',
    path: '/iit-jee/dropper/test-series?open=test-series',
    defaultCaption: 'Scan to Explore Rankers Path Test Series',
    icon: BookOpen
  },
  {
    id: 'CUSTOM',
    label: 'Custom URL',
    desc: 'Generate high-res QR for any link or campaign',
    path: '',
    defaultCaption: 'Scan QR Code to Open Link',
    icon: Link2
  }
];

const COLOR_THEMES = [
  { id: 'NAVY', label: 'Brand Navy', dark: '#0B1B3D', light: '#FFFFFF' },
  { id: 'BLACK', label: 'Print Black', dark: '#000000', light: '#FFFFFF' },
  { id: 'CRIMSON', label: 'Brand Red', dark: '#991B1B', light: '#FFFFFF' },
  { id: 'EMERALD', label: 'Deep Green', dark: '#065F46', light: '#FFFFFF' }
];

function buildTrackedUrl(baseUrl, targetType, customUrl, refTag) {
  const cleanBase = String(PUBLIC_PORTAL_URL || 'https://rankerspath.co.in').replace(/\/$/, '');
  let raw = '';

  if (targetType === 'CUSTOM') {
    raw = String(customUrl || '').trim();
  } else {
    const preset = QR_PRESETS.find((p) => p.id === targetType) || QR_PRESETS[0];
    raw = `${cleanBase}${preset.path}`;
  }

  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    const cleanRef = String(refTag || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '');
    if (cleanRef) {
      parsed.searchParams.set('ref', cleanRef);
    }
    return parsed.toString();
  } catch (err) {
    return raw;
  }
}

function triggerDownload(href, filename) {
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

function downloadSvgFile(svgMarkup, filename) {
  const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  triggerDownload(url, filename);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function wrapTextLines(ctx, text, maxWidth) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    const testLine = line ? `${line} ${word}` : word;
    if (ctx.measureText(testLine).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = testLine;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}

function downloadPosterCardPng(item) {
  if (!item?.pngDataUrl) return;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1000;
    canvas.height = 1260;
    const ctx = canvas.getContext('2d');

    // Outer white card background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Top Brand Navy Header Banner
    ctx.fillStyle = '#0B1B3D';
    ctx.fillRect(0, 0, canvas.width, 200);

    // Brand Yellow Accent Strip
    ctx.fillStyle = '#F5B800';
    ctx.fillRect(0, 200, canvas.width, 12);

    // Brand Title
    ctx.fillStyle = '#F5B800';
    ctx.font = 'bold 48px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('RANKERS PATH', canvas.width / 2, 88);

    ctx.fillStyle = '#E2E8F0';
    ctx.font = '600 24px system-ui, -apple-system, sans-serif';
    ctx.fillText('IIT-JEE  •  NEET-UG  •  FOUNDATION', canvas.width / 2, 140);

    // QR Title
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 36px system-ui, -apple-system, sans-serif';
    ctx.fillText((item.title || 'Scan QR Code').slice(0, 42), canvas.width / 2, 285);

    // QR Frame
    const qrSize = 600;
    const qrX = (canvas.width - qrSize) / 2;
    const qrY = 330;
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 4;
    ctx.strokeRect(qrX - 18, qrY - 18, qrSize + 36, qrSize + 36);
    ctx.drawImage(img, qrX, qrY, qrSize, qrSize);

    // Caption lines
    ctx.fillStyle = '#1E293B';
    ctx.font = 'bold 28px system-ui, -apple-system, sans-serif';
    const lines = wrapTextLines(ctx, item.caption || 'Point your phone camera to scan & open', 840);
    lines.forEach((line, idx) => {
      ctx.fillText(line, canvas.width / 2, 1020 + idx * 40);
    });

    // Bottom URL pill
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(90, 1145, 820, 62);
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2;
    ctx.strokeRect(90, 1145, 820, 62);
    ctx.fillStyle = '#0B1B3D';
    ctx.font = '600 22px ui-monospace, monospace';
    ctx.fillText((item.targetUrl || '').slice(0, 58), canvas.width / 2, 1184);

    const safeName = (item.title || 'rankers-qr').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    triggerDownload(canvas.toDataURL('image/png'), `${safeName}-print-card.png`);
  };
  img.src = item.pngDataUrl;
}

export default function QrCodeStudioDesk() {
  const [savedQrs, setSavedQrs] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [form, setForm] = useState({
    title: 'RSAT Scholarship Pamphlet QR',
    targetType: 'RSAT',
    customUrl: '',
    refTag: 'pamphlet-2026',
    caption: QR_PRESETS[1].defaultCaption,
    themeId: 'NAVY'
  });

  const [previewAssets, setPreviewAssets] = useState({ pngDataUrl: '', svgMarkup: '' });
  const [previewLoading, setPreviewLoading] = useState(false);

  const selectedTheme = useMemo(
    () => COLOR_THEMES.find((t) => t.id === form.themeId) || COLOR_THEMES[0],
    [form.themeId]
  );

  const computedUrl = useMemo(
    () => buildTrackedUrl(PUBLIC_PORTAL_URL, form.targetType, form.customUrl, form.refTag),
    [form.targetType, form.customUrl, form.refTag]
  );

  const loadQrList = async () => {
    setLoadingList(true);
    try {
      const res = await adminApi.getQrCodes();
      if (res?.success && Array.isArray(res.data)) {
        setSavedQrs(res.data);
      }
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    loadQrList();
  }, []);

  useEffect(() => {
    if (!computedUrl || !/^https?:\/\/.+/i.test(computedUrl)) {
      setPreviewAssets({ pngDataUrl: '', svgMarkup: '' });
      return;
    }

    const timer = setTimeout(async () => {
      setPreviewLoading(true);
      try {
        const res = await adminApi.previewQrCode({
          targetUrl: computedUrl,
          darkColor: selectedTheme.dark,
          lightColor: selectedTheme.light
        });
        if (res?.success && res.data) {
          setPreviewAssets(res.data);
        }
      } finally {
        setPreviewLoading(false);
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [computedUrl, selectedTheme.dark, selectedTheme.light]);

  const handleSelectPreset = (preset) => {
    setForm((prev) => ({
      ...prev,
      targetType: preset.id,
      title: preset.id === 'CUSTOM' ? prev.title : `${preset.label} QR`,
      caption: preset.defaultCaption
    }));
  };

  const handleCreateQr = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!form.title.trim()) {
      setErrorMsg('Please enter a QR / Pamphlet Title.');
      return;
    }
    if (!computedUrl || !/^https?:\/\/.+/i.test(computedUrl)) {
      setErrorMsg('Please enter a valid URL starting with https:// or http://');
      return;
    }

    setSaving(true);
    try {
      const res = await adminApi.createQrCode({
        title: form.title.trim(),
        targetType: form.targetType,
        targetUrl: computedUrl,
        refTag: form.refTag.trim(),
        caption: form.caption.trim(),
        darkColor: selectedTheme.dark,
        lightColor: selectedTheme.light
      });
      if (res?.success && res.data) {
        setSavedQrs((prev) => [res.data, ...prev]);
        setSuccessMsg(`QR Code "${res.data.title}" saved! Neeche se PNG, SVG ya Print Poster download karein.`);
      } else {
        setErrorMsg(res?.message || 'Could not generate QR code');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleCopyUrl = async (url, id) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch (err) {}
  };

  const handleDeleteQr = async (item) => {
    if (!window.confirm(`Delete saved QR "${item.title}"?`)) return;
    const res = await adminApi.deleteQrCode(item.id);
    if (res?.success) {
      setSavedQrs((prev) => prev.filter((q) => q.id !== item.id));
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in pb-10">
      {/* Top Hero Banner */}
      <div className="bg-gradient-to-r from-[#08122b] via-brand-navy to-[#132963] text-white rounded-3xl p-6 sm:p-8 shadow-xl border border-brand-yellow/30">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-yellow text-brand-navy text-[10px] font-black uppercase tracking-wider mb-3">
              <QrCode className="w-3.5 h-3.5" />
              Pamphlet &amp; Poster QR Studio
            </div>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
              Create Print-Ready QR Codes for Coaching Promotions
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl leading-relaxed">
              Website, RSAT, RANKEX aur Online Admission ke crisp Vector SVG &amp; Print-Ready Poster Cards banayein — students phone camera se scan karke bina spelling mistake seedhe sahi page khol lenge.
            </p>
          </div>
          <div className="px-4 py-3 rounded-2xl bg-white/10 border border-white/15 text-xs space-y-1 shrink-0">
            <p className="font-black text-brand-yellow flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" /> Print Quality Ready
            </p>
            <p className="text-slate-300">1200px PNG + Infinite SVG + Poster Card</p>
          </div>
        </div>
      </div>

      {/* Creator Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Form */}
        <form
          onSubmit={handleCreateQr}
          className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 shadow-xs p-5 sm:p-7 space-y-5"
        >
          <div>
            <label className="block text-xs font-black uppercase tracking-wider text-slate-500 mb-2.5">
              1. Choose QR Destination (Scan Par Kya Khule?)
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {QR_PRESETS.map((preset) => {
                const Icon = preset.icon;
                const active = form.targetType === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset)}
                    className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                      active
                        ? 'border-brand-navy bg-brand-yellow/15 ring-2 ring-brand-yellow'
                        : 'border-slate-200 hover:border-slate-300 bg-slate-50/50'
                    }`}
                  >
                    <Icon className={`w-4 h-4 mb-1.5 ${active ? 'text-brand-navy' : 'text-slate-500'}`} />
                    <p className="text-xs font-black text-slate-900">{preset.label}</p>
                    <p className="text-[10px] text-slate-500 leading-snug mt-0.5">{preset.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-bold text-slate-800 mb-1">QR / Pamphlet Title *</label>
              <input
                type="text"
                required
                placeholder="e.g. Vijay Nagar Poster - RSAT 2026"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold focus:outline-none focus:ring-2 focus:ring-brand-yellow"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-800 mb-1">Pamphlet / Source Tag (Optional)</label>
              <input
                type="text"
                placeholder="e.g. vijaynagar-poster"
                value={form.refTag}
                onChange={(e) => setForm({ ...form, refTag: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono font-semibold focus:outline-none focus:ring-2 focus:ring-brand-yellow"
              />
            </div>
          </div>

          {form.targetType === 'CUSTOM' && (
            <div className="text-xs">
              <label className="block font-bold text-slate-800 mb-1">Custom Destination URL *</label>
              <input
                type="url"
                required
                placeholder="https://rankerspath.co.in/courses/neet-ug"
                value={form.customUrl}
                onChange={(e) => setForm({ ...form, customUrl: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono focus:outline-none focus:ring-2 focus:ring-brand-yellow"
              />
            </div>
          )}

          <div className="text-xs">
            <label className="block font-bold text-slate-800 mb-1">Printable Poster Caption</label>
            <input
              type="text"
              placeholder="Scan to Register for RSAT Scholarship..."
              value={form.caption}
              onChange={(e) => setForm({ ...form, caption: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold focus:outline-none focus:ring-2 focus:ring-brand-yellow"
            />
          </div>

          {/* Color Theme */}
          <div className="text-xs">
            <label className="block font-bold text-slate-800 mb-2">QR Print Color</label>
            <div className="flex flex-wrap gap-2">
              {COLOR_THEMES.map((theme) => (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => setForm({ ...form, themeId: theme.id })}
                  className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
                    form.themeId === theme.id
                      ? 'border-brand-navy bg-slate-100 ring-2 ring-brand-yellow'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-slate-300"
                    style={{ backgroundColor: theme.dark }}
                  />
                  {theme.label}
                </button>
              ))}
            </div>
          </div>

          {/* Final URL Strip */}
          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <span className="block text-[10px] font-black uppercase text-slate-400">Generated Target URL</span>
              <span className="font-mono font-bold text-slate-800 truncate block">{computedUrl || 'Enter valid URL...'}</span>
            </div>
            {computedUrl && (
              <button
                type="button"
                onClick={() => handleCopyUrl(computedUrl, 'preview-url')}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 font-bold flex items-center gap-1 shrink-0"
              >
                {copiedId === 'preview-url' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedId === 'preview-url' ? 'Copied' : 'Copy'}</span>
              </button>
            )}
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
              {errorMsg}
            </div>
          )}
          {successMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
              {successMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={saving || !computedUrl}
            className="w-full py-3.5 rounded-2xl bg-brand-navy hover:bg-[#081533] text-brand-yellow font-black text-xs uppercase tracking-wider shadow-md transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span>{saving ? 'Generating & Saving QR...' : 'Save QR to Library'}</span>
          </button>
        </form>

        {/* Right Live Print Card Preview */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 shadow-xs p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-wider text-slate-500">
              Live Pamphlet Poster Preview
            </span>
            {previewLoading && <span className="text-[11px] font-bold text-slate-400">Updating...</span>}
          </div>

          <div className="rounded-3xl border-2 border-slate-200 overflow-hidden shadow-sm bg-white mx-auto w-full max-w-sm">
            <div className="bg-brand-navy px-4 py-3 text-center border-b-4 border-brand-yellow">
              <p className="text-brand-yellow font-black text-base tracking-wide">RANKERS PATH</p>
              <p className="text-[10px] text-slate-300 font-bold uppercase tracking-widest">
                IIT-JEE &bull; NEET-UG &bull; FOUNDATION
              </p>
            </div>
            <div className="p-5 text-center space-y-3">
              <h4 className="font-black text-sm text-slate-900 truncate">{form.title || 'QR Preview'}</h4>
              <div className="w-52 h-52 mx-auto rounded-2xl border border-slate-200 p-2 bg-white flex items-center justify-center">
                {previewAssets.pngDataUrl ? (
                  <img src={previewAssets.pngDataUrl} alt="QR Code Preview" className="w-full h-full object-contain" />
                ) : (
                  <QrCode className="w-16 h-16 text-slate-300" />
                )}
              </div>
              <p className="text-xs font-bold text-slate-700 leading-snug min-h-[2rem]">
                {form.caption || 'Scan QR Code with Phone Camera'}
              </p>
              <p className="text-[10px] font-mono text-slate-500 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200 truncate">
                {computedUrl}
              </p>
            </div>
          </div>

          {/* Instant Export Buttons */}
          <div className="grid grid-cols-3 gap-2 pt-2">
            <button
              type="button"
              disabled={!previewAssets.pngDataUrl}
              onClick={() =>
                triggerDownload(
                  previewAssets.pngDataUrl,
                  `${(form.title || 'rankers-qr').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`
                )
              }
              className="py-2.5 px-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-black flex items-center justify-center gap-1 disabled:opacity-40 cursor-pointer"
            >
              <ImageIcon className="w-3.5 h-3.5" /> PNG
            </button>
            <button
              type="button"
              disabled={!previewAssets.svgMarkup}
              onClick={() =>
                downloadSvgFile(
                  previewAssets.svgMarkup,
                  `${(form.title || 'rankers-qr').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.svg`
                )
              }
              className="py-2.5 px-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-[11px] font-black flex items-center justify-center gap-1 disabled:opacity-40 cursor-pointer"
            >
              <FileCode2 className="w-3.5 h-3.5" /> SVG (Print)
            </button>
            <button
              type="button"
              disabled={!previewAssets.pngDataUrl}
              onClick={() =>
                downloadPosterCardPng({
                  title: form.title,
                  caption: form.caption,
                  targetUrl: computedUrl,
                  pngDataUrl: previewAssets.pngDataUrl
                })
              }
              className="py-2.5 px-2 rounded-xl bg-brand-yellow hover:bg-[#e6a500] text-brand-navy text-[11px] font-black flex items-center justify-center gap-1 disabled:opacity-40 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> Poster Card
            </button>
          </div>
        </div>
      </div>

      {/* Saved QR Campaigns Library */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="font-black text-base text-slate-900">Saved Pamphlet &amp; Portal QR Library ({savedQrs.length})</h3>
            <p className="text-[11px] text-slate-500">Saved QR codes kabhi bhi dubara download ya print kar sakte hain</p>
          </div>
        </div>

        {loadingList ? (
          <div className="p-10 text-center text-xs font-bold text-slate-400">Loading saved QR codes...</div>
        ) : savedQrs.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <QrCode className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-700">Abhi koi saved QR code nahi hai.</p>
            <p className="text-xs text-slate-500">Upar se Website, RSAT ya RANKEX choose karke &ldquo;Save QR to Library&rdquo; dabayein.</p>
          </div>
        ) : (
          <div className="p-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {savedQrs.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-2xl border border-slate-200 hover:border-slate-300 bg-white flex flex-col justify-between gap-3"
              >
                <div className="flex items-start gap-3.5">
                  <img
                    src={item.pngDataUrl}
                    alt={item.title}
                    className="w-24 h-24 rounded-xl border border-slate-200 p-1 bg-white shrink-0"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-brand-yellow/20 text-brand-navy">
                        {item.targetType}
                      </span>
                      {item.refTag && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-slate-100 text-slate-600">
                          {item.refTag}
                        </span>
                      )}
                    </div>
                    <h4 className="font-black text-sm text-slate-900 truncate">{item.title}</h4>
                    <p className="text-[11px] text-slate-500 line-clamp-2">{item.caption}</p>
                    <a
                      href={item.targetUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[10px] font-mono text-indigo-700 hover:underline inline-flex items-center gap-1 max-w-full truncate"
                    >
                      <span className="truncate">{item.targetUrl}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-1.5 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() =>
                        triggerDownload(
                          item.pngDataUrl,
                          `${item.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`
                        )
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3 h-3" /> PNG
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadSvgFile(
                          item.svgMarkup,
                          `${item.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.svg`
                        )
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <FileCode2 className="w-3 h-3" /> SVG
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadPosterCardPng(item)}
                      className="px-2.5 py-1.5 rounded-lg bg-brand-yellow/30 hover:bg-brand-yellow/50 text-brand-navy text-[11px] font-black flex items-center gap-1 cursor-pointer"
                    >
                      <Printer className="w-3 h-3" /> Card
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyUrl(item.targetUrl, item.id)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      {copiedId === item.id ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeleteQr(item)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                    title="Delete QR"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
