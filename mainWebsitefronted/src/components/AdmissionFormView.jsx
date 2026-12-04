import React, { useState } from 'react';
import {
  ArrowLeft,
  Printer,
  CheckCircle2,
  AlertCircle,
  Upload,
  Camera,
  FileText,
  Sparkles,
  User,
  ShieldCheck,
  FileCheck2,
  Trash2,
  Send,
  Download
} from 'lucide-react';
import { api } from '../services/api';

const DOCUMENT_FIELDS = [
  {
    key: 'marksheetDoc',
    label: 'Last Qualifying Marksheet (Class X / XII)',
    hint: 'Self-attested photo or PDF (Max 1.5 MB)'
  },
  {
    key: 'aadharDoc',
    label: 'Student Aadhaar Card / Photo ID',
    hint: 'Front & back copy, image or PDF (Max 1.5 MB)'
  },
  {
    key: 'scholarshipDoc',
    label: 'Scholarship / RSAT / Fee Proof (Optional)',
    hint: 'Scorecard, DD slip, or receipt if applicable'
  }
];

function BrandHeaderMark({ className = 'h-12 w-auto' }) {
  return (
    <span className="inline-flex flex-col items-stretch">
      <img
        src="/assets/web/header-logo.png"
        alt="RankersPath - Safalta Ka Sankalp"
        className={`object-contain select-none ${className}`}
        draggable="false"
      />
      <span className="block h-[3px] w-full bg-[#E11D24] rounded-full mt-1" aria-hidden="true" />
    </span>
  );
}

function readCompressedImage(file, maxWidth = 800, quality = 0.85) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Could not process image file.'));
      img.src = event.target.result;
    };
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });
}

export default function AdmissionFormView({ onBack, isModal = false }) {
  // 'hub' (initial Apply / Offline choice) | 'online' (clean online form) | 'offline' (official 2-page printable form)
  const [activeMode, setActiveMode] = useState('hub');
  const [formMode, setFormMode] = useState('fill'); // 'fill' or 'print-blank' inside offline sheet
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');

  const initialForm = {
    stream: 'NEET',
    targetClass: 'XI studying',
    firstName: '',
    lastName: '',
    fatherName: '',
    motherName: '',
    fatherOccupation: '',
    motherOccupation: '',
    dob: '',
    gender: 'Male',
    bloodGroup: '',
    category: 'GEN',
    nationality: 'Indian',
    aadharNo: '',
    address: '',
    city: 'Indore',
    state: 'Madhya Pradesh',
    pin: '',
    phoneResidence: '',
    phoneOffice: '',
    parentMobile: '',
    studentMobile: '',
    smsMobile: '',
    email: '',
    facebookId: '',
    twitterId: '',
    studentClassCategory: 'X passed / XI studying',
    schoolName: '',
    marksX: '',
    marksXII: '',
    gradeScience: '',
    gradeMaths: '',
    examBoard: 'CBSE',
    scholarshipEligibility: '15%',
    source: 'Website',
    place: 'Indore',
    date: new Date().toISOString().split('T')[0],
    studentSignatureName: '',
    parentSignatureName: '',
    declarationAccepted: true,
    photoUrl: '',
    documents: {
      marksheetDoc: null,
      aadharDoc: null,
      scholarshipDoc: null
    }
  };

  const [formData, setFormData] = useState(initialForm);

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleQuickFillDemo = () => {
    setFormData((prev) => ({
      ...prev,
      stream: 'NEET',
      targetClass: 'XII Passed',
      firstName: 'Rahul',
      lastName: 'Verma',
      fatherName: 'Suresh Verma',
      motherName: 'Meena Verma',
      fatherOccupation: 'Government Officer',
      motherOccupation: 'Homemaker',
      dob: '2007-06-18',
      gender: 'Male',
      bloodGroup: 'B+',
      category: 'GEN',
      nationality: 'Indian',
      aadharNo: '874521096321',
      address: '74, Scheme No. 54, Near Satya Sai Square, Vijay Nagar',
      city: 'Indore',
      state: 'Madhya Pradesh',
      pin: '452010',
      phoneResidence: '0731-255987',
      phoneOffice: '',
      parentMobile: '9826011223',
      studentMobile: '9131445566',
      smsMobile: '9131445566',
      email: 'rahul.verma26@gmail.com',
      facebookId: '',
      twitterId: '',
      studentClassCategory: 'XII passed',
      schoolName: 'Delhi Public School (DPS) Nipania, Indore',
      marksX: '93.5',
      marksXII: '88.2',
      gradeScience: 'A1',
      gradeMaths: 'A1',
      examBoard: 'CBSE',
      scholarshipEligibility: '50%',
      source: 'Friends/Relatives',
      place: 'Indore',
      date: new Date().toISOString().split('T')[0],
      studentSignatureName: 'Rahul Verma',
      parentSignatureName: 'Suresh Verma',
      declarationAccepted: true
    }));
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      setErrorMessage('Passport photograph must be smaller than 3 MB.');
      return;
    }
    try {
      const compressed = await readCompressedImage(file, 400, 0.85);
      setFormData((prev) => ({ ...prev, photoUrl: compressed }));
      setErrorMessage('');
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  const handleDocumentUpload = async (docKey, e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 1.5 * 1024 * 1024) {
      setErrorMessage(`${file.name} exceeds 1.5 MB limit. Please upload a smaller scan or PDF.`);
      return;
    }

    try {
      let dataUrl = '';
      if (file.type.startsWith('image/')) {
        dataUrl = await readCompressedImage(file, 900, 0.8);
      } else {
        dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = (ev) => resolve(ev.target.result);
          reader.onerror = () => reject(new Error('Could not read uploaded document.'));
          reader.readAsDataURL(file);
        });
      }

      setFormData((prev) => ({
        ...prev,
        documents: {
          ...prev.documents,
          [docKey]: {
            name: file.name,
            type: file.type,
            size: file.size,
            dataUrl
          }
        }
      }));
      setErrorMessage('');
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  const handleRemoveDocument = (docKey) => {
    setFormData((prev) => ({
      ...prev,
      documents: {
        ...prev.documents,
        [docKey]: null
      }
    }));
  };

  const handleSubmit = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setErrorMessage('');

    if (!formData.firstName.trim()) {
      setErrorMessage('Please enter First Name.');
      return;
    }
    if (!formData.parentMobile.trim() && !formData.studentMobile.trim()) {
      setErrorMessage('Please enter at least one contact mobile number.');
      return;
    }
    const cleanEmail = (formData.email || '').trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMessage('Student Email ID is compulsory. Please enter a valid email address (used for approval notification, login & password reset OTP).');
      return;
    }
    if (!formData.declarationAccepted) {
      setErrorMessage('Please accept the declaration terms to proceed.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.submitAdmission({ ...formData, email: cleanEmail.toLowerCase() });
      if (res.success) {
        setSubmitSuccess(res.data);
      } else {
        setErrorMessage(res.message || 'Error submitting application form.');
      }
    } catch (err) {
      setErrorMessage(err.message || 'Network error submitting application.');
    } finally {
      setSubmitting(false);
    }
  };

  const openOfflineSheetAndPrint = (mode = 'print-blank', autoPrint = false) => {
    setFormMode(mode);
    setActiveMode('offline');
    if (autoPrint) {
      setTimeout(() => {
        window.print();
      }, 250);
    }
  };

  const uploadedDocsCount = Object.values(formData.documents || {}).filter(Boolean).length;

  const inputClass =
    'w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-navy focus:outline-2 focus:outline-offset-0 focus:outline-brand-navy transition';

  // ============================================================================
  // MODE 1: LANDING HUB (Clean Admission Portal Entry — No Cluttered Paper Form)
  // ============================================================================
  if (activeMode === 'hub') {
    return (
      <div className={`${isModal ? 'bg-slate-50 text-slate-800 p-4 sm:p-6' : 'min-h-screen bg-slate-50 text-slate-800 py-8 sm:py-12 px-4'}`}>
        <div className="max-w-4xl mx-auto space-y-6">
          {!isModal && (
            <div>
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-brand-navy bg-white hover:bg-slate-100 border border-slate-200 px-4 py-2.5 rounded-xl shadow-xs transition cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Back to Website</span>
              </button>
            </div>
          )}

          <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden">
            <div className="p-6 sm:p-10 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-6 bg-gradient-to-br from-white via-slate-50/70 to-amber-50/40">
              <div className="space-y-3">
                <BrandHeaderMark className="h-10 sm:h-12 w-auto" />
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-brand-navy bg-brand-yellow/25 px-3 py-1 rounded-full">
                    Session 2026–27 Open
                  </span>
                  <h1 className="text-2xl sm:text-3xl font-black text-brand-navy mt-2">
                    RankersPath Admissions Portal
                  </h1>
                  <p className="text-sm text-slate-600 mt-1 max-w-xl">
                    Apply online with instant application number &amp; document upload, or download/print the official 2-page offline form to submit at Vijay Nagar Campus.
                  </p>
                </div>
              </div>
            </div>

            <div className="p-6 sm:p-10 grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Online Apply Card */}
              <div className="rounded-2xl border-2 border-brand-navy/15 bg-gradient-to-br from-[#0B1B3D] to-[#122B61] text-white p-6 sm:p-7 flex flex-col justify-between shadow-lg">
                <div className="space-y-3">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider bg-brand-yellow text-brand-navy px-3 py-1 rounded-full">
                    Recommended &bull; Instant ID
                  </span>
                  <h2 className="text-xl sm:text-2xl font-black">Apply Online</h2>
                  <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                    Fill your personal, parent &amp; academic details online and upload your passport photo, marksheet, and Aadhaar card directly.
                  </p>
                  <ul className="text-xs text-slate-300 space-y-1.5 pt-2">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>All NEET-UG, IIT-JEE &amp; Foundation batches</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>Upload photo, marksheet &amp; ID proof</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>Submit online without printing (print copy optional)</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>Approval &amp; Student Login sent via Email / WhatsApp</span>
                    </li>
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveMode('online')}
                  className="mt-6 w-full py-3.5 px-5 rounded-xl bg-brand-yellow hover:bg-amber-400 text-brand-navy font-black text-sm uppercase tracking-wider shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>Apply for Admission</span>
                </button>
              </div>

              {/* Offline Form Card */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 sm:p-7 flex flex-col justify-between">
                <div className="space-y-3">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider bg-white border border-slate-200 text-slate-700 px-3 py-1 rounded-full">
                    Paper Form (2 Pages)
                  </span>
                  <h2 className="text-xl sm:text-2xl font-black text-brand-navy">Fill Offline / Print Form</h2>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    Prefer filling by hand? Download as PDF or print the official 2-page blank Admission Form and submit it at our Vijay Nagar campus desk.
                  </p>
                  <ul className="text-xs text-slate-600 space-y-1.5 pt-2">
                    <li className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-brand-navy shrink-0" />
                      <span>Official Page 1 (Details) + Page 2 (Terms &amp; Checklist)</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Printer className="w-4 h-4 text-brand-navy shrink-0" />
                      <span>Ready for A4 Print or Save as PDF</span>
                    </li>
                  </ul>
                </div>

                <div className="mt-6 flex flex-col sm:flex-row gap-2.5">
                  <button
                    type="button"
                    onClick={() => openOfflineSheetAndPrint('print-blank', true)}
                    className="flex-1 py-3.5 px-4 rounded-xl bg-white hover:bg-slate-100 text-brand-navy border-2 border-brand-navy font-black text-xs sm:text-sm transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4" aria-hidden="true" />
                    <span>Print / Download Form</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openOfflineSheetAndPrint('print-blank', false)}
                    className="py-3.5 px-4 rounded-xl bg-slate-200/70 hover:bg-slate-200 text-slate-800 font-bold text-xs transition cursor-pointer"
                  >
                    Preview
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // MODE 2: ONLINE ADMISSION FORM (Clean Interactive Form + Document Uploads)
  // ============================================================================
  if (activeMode === 'online') {
    return (
      <div className={`${isModal ? 'bg-slate-100 text-slate-800 p-4 sm:p-6' : 'min-h-screen bg-slate-100 text-slate-800 py-6 sm:py-10 px-4'}`}>
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Top Bar */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setActiveMode('hub')}
                className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase text-brand-navy bg-slate-100 hover:bg-slate-200 px-3.5 py-2 rounded-xl transition cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Back</span>
              </button>
              <BrandHeaderMark className="h-8 sm:h-9 w-auto" />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleQuickFillDemo}
                className="px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold rounded-xl transition inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                <span>Auto-Fill Demo</span>
              </button>

              <button
                type="button"
                onClick={() => openOfflineSheetAndPrint('print-blank', true)}
                className="px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-bold rounded-xl transition inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Offline Form</span>
              </button>
            </div>
          </div>

          {/* Main Application Form */}
          <form
            onSubmit={handleSubmit}
            aria-labelledby="online-admission-heading"
            className="bg-white rounded-3xl border border-slate-200 shadow-xl p-6 sm:p-8 space-y-8"
          >
            <div className="border-b border-slate-200 pb-5">
              <h1 id="online-admission-heading" className="text-xl sm:text-2xl font-black text-brand-navy">
                Online Admission Application Form (2026–27)
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Complete all mandatory fields (<span className="text-red-600 font-bold">*</span>) and upload supporting documents.
              </p>
            </div>

            {/* Section 1: Program & Course */}
            <fieldset className="space-y-4">
              <legend className="text-sm font-black uppercase tracking-wider text-brand-navy border-b border-slate-200 pb-2 w-full">
                1. Course Applied For
              </legend>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  {
                    stream: 'NEET',
                    title: 'NEET (Medical)',
                    tag: 'UG',
                    options: [
                      { label: 'XI studying', value: 'XI studying' },
                      { label: 'XII studying', value: 'XII studying' },
                      { label: 'XII Passed (Dropper)', value: 'XII Passed' }
                    ]
                  },
                  {
                    stream: 'IIT/JEE',
                    title: 'IIT / JEE (Engg)',
                    tag: 'Main + Adv',
                    options: [
                      { label: 'XI studying', value: 'XI studying' },
                      { label: 'XII studying', value: 'XII studying' },
                      { label: 'XII Passed (Dropper)', value: 'XII Passed' }
                    ]
                  },
                  {
                    stream: 'Other Classes',
                    title: 'Foundation (PNCF)',
                    tag: '9th & 10th',
                    options: [
                      { label: '9th Class Foundation', value: '9th' },
                      { label: '10th Class Foundation', value: '10th' }
                    ]
                  }
                ].map((group) => (
                  <div key={group.stream} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                      <span className="text-xs font-black text-brand-navy">{group.title}</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-brand-yellow/30 text-brand-navy">
                        {group.tag}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {group.options.map((opt) => {
                        const checked = formData.stream === group.stream && formData.targetClass === opt.value;
                        return (
                          <label
                            key={opt.value}
                            className={`flex items-center gap-2.5 p-2 rounded-xl cursor-pointer text-xs transition ${
                              checked
                                ? 'bg-brand-navy text-white font-bold shadow-xs'
                                : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200'
                            }`}
                          >
                            <input
                              type="radio"
                              name="courseSelection"
                              checked={checked}
                              onChange={() => {
                                handleInputChange('stream', group.stream);
                                handleInputChange('targetClass', opt.value);
                              }}
                              className="accent-brand-yellow"
                            />
                            <span>{opt.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </fieldset>

            {/* Section 2: Personal Details */}
            <fieldset className="space-y-4">
              <legend className="text-sm font-black uppercase tracking-wider text-brand-navy border-b border-slate-200 pb-2 w-full">
                2. Student &amp; Parent Details
              </legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="adm-firstName" className="block text-xs font-bold text-slate-700 mb-1.5">
                    First Name <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="adm-firstName"
                    name="firstName"
                    type="text"
                    required
                    autoComplete="given-name"
                    value={formData.firstName}
                    onChange={(e) => handleInputChange('firstName', e.target.value.toUpperCase())}
                    placeholder="e.g. ADITYA"
                    className={`${inputClass} uppercase font-semibold`}
                  />
                </div>

                <div>
                  <label htmlFor="adm-lastName" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Last Name <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="adm-lastName"
                    name="lastName"
                    type="text"
                    required
                    autoComplete="family-name"
                    value={formData.lastName}
                    onChange={(e) => handleInputChange('lastName', e.target.value.toUpperCase())}
                    placeholder="e.g. SHARMA"
                    className={`${inputClass} uppercase font-semibold`}
                  />
                </div>

                <div>
                  <label htmlFor="adm-fatherName" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Father&apos;s / Guardian&apos;s Name <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="adm-fatherName"
                    name="fatherName"
                    type="text"
                    required
                    value={formData.fatherName}
                    onChange={(e) => handleInputChange('fatherName', e.target.value.toUpperCase())}
                    placeholder="FATHER'S FULL NAME"
                    className={`${inputClass} uppercase`}
                  />
                </div>

                <div>
                  <label htmlFor="adm-motherName" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Mother&apos;s Name
                  </label>
                  <input
                    id="adm-motherName"
                    name="motherName"
                    type="text"
                    value={formData.motherName}
                    onChange={(e) => handleInputChange('motherName', e.target.value.toUpperCase())}
                    placeholder="MOTHER'S FULL NAME"
                    className={`${inputClass} uppercase`}
                  />
                </div>

                <div>
                  <label htmlFor="adm-fatherOcc" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Father&apos;s Occupation
                  </label>
                  <input
                    id="adm-fatherOcc"
                    name="fatherOccupation"
                    type="text"
                    value={formData.fatherOccupation}
                    onChange={(e) => handleInputChange('fatherOccupation', e.target.value)}
                    placeholder="e.g. Business / Engineer"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="adm-motherOcc" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Mother&apos;s Occupation
                  </label>
                  <input
                    id="adm-motherOcc"
                    name="motherOccupation"
                    type="text"
                    value={formData.motherOccupation}
                    onChange={(e) => handleInputChange('motherOccupation', e.target.value)}
                    placeholder="e.g. Homemaker / Teacher"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="adm-dob" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Date of Birth <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="adm-dob"
                    name="dob"
                    type="date"
                    required
                    autoComplete="bday"
                    value={formData.dob}
                    onChange={(e) => handleInputChange('dob', e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="adm-gender" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Gender <span className="text-red-600">*</span>
                  </label>
                  <select
                    id="adm-gender"
                    name="gender"
                    value={formData.gender}
                    onChange={(e) => handleInputChange('gender', e.target.value)}
                    className={inputClass}
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="adm-bloodGroup" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Blood Group
                  </label>
                  <input
                    id="adm-bloodGroup"
                    name="bloodGroup"
                    type="text"
                    value={formData.bloodGroup}
                    onChange={(e) => handleInputChange('bloodGroup', e.target.value.toUpperCase())}
                    placeholder="e.g. B+, O+"
                    className={`${inputClass} uppercase`}
                  />
                </div>

                <div>
                  <label htmlFor="adm-category" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Category <span className="text-red-600">*</span>
                  </label>
                  <select
                    id="adm-category"
                    name="category"
                    value={formData.category}
                    onChange={(e) => handleInputChange('category', e.target.value)}
                    className={inputClass}
                  >
                    <option value="GEN">GEN (General)</option>
                    <option value="OBC">OBC (Other Backward Class)</option>
                    <option value="SC">SC (Scheduled Caste)</option>
                    <option value="ST">ST (Scheduled Tribe)</option>
                    <option value="PH">PH (Physically Handicapped)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="adm-nationality" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Nationality
                  </label>
                  <input
                    id="adm-nationality"
                    name="nationality"
                    type="text"
                    value={formData.nationality}
                    onChange={(e) => handleInputChange('nationality', e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="adm-aadhar" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Aadhar Number (12 Digits)
                  </label>
                  <input
                    id="adm-aadhar"
                    name="aadharNo"
                    type="text"
                    inputMode="numeric"
                    maxLength={12}
                    value={formData.aadharNo}
                    onChange={(e) => handleInputChange('aadharNo', e.target.value.replace(/\D/g, ''))}
                    placeholder="12-digit Aadhar Number"
                    className={`${inputClass} font-mono tracking-wider`}
                  />
                </div>
              </div>
            </fieldset>

            {/* Section 3: Address & Contact */}
            <fieldset className="space-y-4">
              <legend className="text-sm font-black uppercase tracking-wider text-brand-navy border-b border-slate-200 pb-2 w-full">
                3. Correspondence Address &amp; Contact
              </legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="sm:col-span-2 lg:col-span-3">
                  <label htmlFor="adm-address" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Postal Address <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="adm-address"
                    name="address"
                    type="text"
                    required
                    autoComplete="street-address"
                    value={formData.address}
                    onChange={(e) => handleInputChange('address', e.target.value)}
                    placeholder="House / Flat No., Street, Colony, Landmark"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="adm-city" className="block text-xs font-bold text-slate-700 mb-1.5">
                    City <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="adm-city"
                    name="city"
                    type="text"
                    required
                    autoComplete="address-level2"
                    value={formData.city}
                    onChange={(e) => handleInputChange('city', e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="adm-state" className="block text-xs font-bold text-slate-700 mb-1.5">
                    State <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="adm-state"
                    name="state"
                    type="text"
                    required
                    autoComplete="address-level1"
                    value={formData.state}
                    onChange={(e) => handleInputChange('state', e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="adm-pin" className="block text-xs font-bold text-slate-700 mb-1.5">
                    PIN Code
                  </label>
                  <input
                    id="adm-pin"
                    name="pin"
                    type="text"
                    inputMode="numeric"
                    autoComplete="postal-code"
                    maxLength={6}
                    value={formData.pin}
                    onChange={(e) => handleInputChange('pin', e.target.value.replace(/\D/g, ''))}
                    placeholder="452010"
                    className={`${inputClass} font-mono`}
                  />
                </div>

                <div>
                  <label htmlFor="adm-parentMob" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Parent Mobile <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="adm-parentMob"
                    name="parentMobile"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    required
                    maxLength={10}
                    value={formData.parentMobile}
                    onChange={(e) => handleInputChange('parentMobile', e.target.value.replace(/\D/g, ''))}
                    placeholder="10-digit Parent Mobile"
                    className={`${inputClass} font-mono font-bold`}
                  />
                </div>

                <div>
                  <label htmlFor="adm-studentMob" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Student Mobile
                  </label>
                  <input
                    id="adm-studentMob"
                    name="studentMobile"
                    type="tel"
                    inputMode="tel"
                    maxLength={10}
                    value={formData.studentMobile}
                    onChange={(e) => handleInputChange('studentMobile', e.target.value.replace(/\D/g, ''))}
                    placeholder="10-digit Student Mobile"
                    className={`${inputClass} font-mono`}
                  />
                </div>

                <div>
                  <label htmlFor="adm-email" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Student Email ID <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="adm-email"
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    value={formData.email}
                    onChange={(e) => handleInputChange('email', e.target.value)}
                    placeholder="student@example.com"
                    className={inputClass}
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Admin approval details, Student ID &amp; Forgot Password OTP will be sent to this email.
                  </p>
                </div>

                <div>
                  <label htmlFor="adm-resPhone" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Phone (Residence)
                  </label>
                  <input
                    id="adm-resPhone"
                    name="phoneResidence"
                    type="text"
                    value={formData.phoneResidence}
                    onChange={(e) => handleInputChange('phoneResidence', e.target.value)}
                    placeholder="0731-XXXXXX"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="adm-offPhone" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Phone (Office)
                  </label>
                  <input
                    id="adm-offPhone"
                    name="phoneOffice"
                    type="text"
                    value={formData.phoneOffice}
                    onChange={(e) => handleInputChange('phoneOffice', e.target.value)}
                    placeholder="Optional"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="adm-wa" className="block text-xs font-bold text-slate-700 mb-1.5">
                    WhatsApp / Social Handle
                  </label>
                  <input
                    id="adm-wa"
                    name="facebookId"
                    type="text"
                    value={formData.facebookId}
                    onChange={(e) => handleInputChange('facebookId', e.target.value)}
                    placeholder="WhatsApp Number"
                    className={inputClass}
                  />
                </div>
              </div>
            </fieldset>

            {/* Section 4: Academic & Scholarship */}
            <fieldset className="space-y-4">
              <legend className="text-sm font-black uppercase tracking-wider text-brand-navy border-b border-slate-200 pb-2 w-full">
                4. Education &amp; Scholarship Details
              </legend>

              <div className="space-y-4">
                <div>
                  <span className="block text-xs font-bold text-slate-700 mb-2">Student Class Category</span>
                  <div className="flex flex-wrap gap-3">
                    {['X passed / XI studying', 'XII studying', 'XII passed'].map((cat) => (
                      <label
                        key={cat}
                        className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs cursor-pointer transition ${
                          formData.studentClassCategory === cat
                            ? 'bg-sky-50 border-brand-navy font-bold text-brand-navy'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="radio"
                          name="studentClassCategory"
                          checked={formData.studentClassCategory === cat}
                          onChange={() => handleInputChange('studentClassCategory', cat)}
                          className="accent-brand-navy"
                        />
                        <span>{cat}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="sm:col-span-2">
                    <label htmlFor="adm-school" className="block text-xs font-bold text-slate-700 mb-1.5">
                      School / College Name &amp; City
                    </label>
                    <input
                      id="adm-school"
                      name="schoolName"
                      type="text"
                      value={formData.schoolName}
                      onChange={(e) => handleInputChange('schoolName', e.target.value)}
                      placeholder="School / Junior College Name"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="adm-marksX" className="block text-xs font-bold text-slate-700 mb-1.5">
                      Class X Marks (%)
                    </label>
                    <input
                      id="adm-marksX"
                      name="marksX"
                      type="text"
                      inputMode="decimal"
                      value={formData.marksX}
                      onChange={(e) => handleInputChange('marksX', e.target.value)}
                      placeholder="e.g. 92.5"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="adm-marksXII" className="block text-xs font-bold text-slate-700 mb-1.5">
                      Class XII Marks (%)
                    </label>
                    <input
                      id="adm-marksXII"
                      name="marksXII"
                      type="text"
                      inputMode="decimal"
                      value={formData.marksXII}
                      onChange={(e) => handleInputChange('marksXII', e.target.value)}
                      placeholder="PCM / PCB %"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="adm-gradeSci" className="block text-xs font-bold text-slate-700 mb-1.5">
                      Science Grade (Class X)
                    </label>
                    <input
                      id="adm-gradeSci"
                      name="gradeScience"
                      type="text"
                      value={formData.gradeScience}
                      onChange={(e) => handleInputChange('gradeScience', e.target.value.toUpperCase())}
                      placeholder="e.g. A1"
                      className={`${inputClass} uppercase`}
                    />
                  </div>

                  <div>
                    <label htmlFor="adm-gradeMath" className="block text-xs font-bold text-slate-700 mb-1.5">
                      Maths Grade (Class X)
                    </label>
                    <input
                      id="adm-gradeMath"
                      name="gradeMaths"
                      type="text"
                      value={formData.gradeMaths}
                      onChange={(e) => handleInputChange('gradeMaths', e.target.value.toUpperCase())}
                      placeholder="e.g. A1"
                      className={`${inputClass} uppercase`}
                    />
                  </div>

                  <div>
                    <label htmlFor="adm-board" className="block text-xs font-bold text-slate-700 mb-1.5">
                      Exam Board
                    </label>
                    <select
                      id="adm-board"
                      name="examBoard"
                      value={formData.examBoard}
                      onChange={(e) => handleInputChange('examBoard', e.target.value)}
                      className={inputClass}
                    >
                      <option value="CBSE">CBSE</option>
                      <option value="ICSE">ICSE</option>
                      <option value="MP Board">MP Board</option>
                      <option value="Other">Other State Board</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="adm-source" className="block text-xs font-bold text-slate-700 mb-1.5">
                      How did you know about us?
                    </label>
                    <select
                      id="adm-source"
                      name="source"
                      value={formData.source}
                      onChange={(e) => handleInputChange('source', e.target.value)}
                      className={inputClass}
                    >
                      {[
                        'Website',
                        'Promotions Team',
                        'Newspaper',
                        'Teachers',
                        'Friends/Relatives',
                        'Ex-Rankers Students',
                        'Radio/TV'
                      ].map((src) => (
                        <option key={src} value={src}>
                          {src}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-bold text-slate-700 mb-2">
                    Scholarship Eligibility (RSAT / RANKEX / Board Score)
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {['5%', '10%', '15%', '25%', '35%', '45%', '50%', '60%', '70%', '90%', 'Others'].map((pct) => (
                      <label
                        key={pct}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition ${
                          formData.scholarshipEligibility === pct
                            ? 'bg-brand-navy text-white border-brand-navy'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <input
                          type="radio"
                          name="scholarshipEligibility"
                          checked={formData.scholarshipEligibility === pct}
                          onChange={() => handleInputChange('scholarshipEligibility', pct)}
                          className="sr-only"
                        />
                        <span>{pct}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </fieldset>

            {/* Section 5: Document Uploads */}
            <fieldset className="space-y-4">
              <legend className="text-sm font-black uppercase tracking-wider text-brand-navy border-b border-slate-200 pb-2 w-full">
                5. Upload Documents &amp; Photograph
              </legend>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Passport Photo Card */}
                <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 flex items-center gap-4">
                  <div className="w-20 h-24 rounded-xl border border-slate-300 bg-white overflow-hidden flex items-center justify-center shrink-0">
                    {formData.photoUrl ? (
                      <img src={formData.photoUrl} alt="Student preview" className="w-full h-full object-cover" />
                    ) : (
                      <Camera className="w-6 h-6 text-slate-300" aria-hidden="true" />
                    )}
                  </div>
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <p className="text-xs font-extrabold text-brand-navy">Passport Colour Photograph</p>
                    <p className="text-[11px] text-slate-500">Recent photo (JPG/PNG, Max 3 MB)</p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-navy text-white text-xs font-bold cursor-pointer hover:bg-[#081533] transition">
                        <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{formData.photoUrl ? 'Change Photo' : 'Upload Photo'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handlePhotoUpload}
                          className="sr-only"
                        />
                      </label>
                      {formData.photoUrl && (
                        <button
                          type="button"
                          onClick={() => handleInputChange('photoUrl', '')}
                          className="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer"
                          aria-label="Remove photograph"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Marksheet, Aadhar, Scholarship Docs */}
                {DOCUMENT_FIELDS.map((doc) => {
                  const uploaded = formData.documents?.[doc.key];
                  return (
                    <div
                      key={doc.key}
                      className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 flex items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0 flex-1">
                        <p className="text-xs font-extrabold text-brand-navy">{doc.label}</p>
                        {uploaded ? (
                          <p className="text-[11px] font-bold text-emerald-700 flex items-center gap-1 truncate">
                            <FileCheck2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span className="truncate">{uploaded.name}</span>
                          </p>
                        ) : (
                          <p className="text-[11px] text-slate-500">{doc.hint}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-300 hover:border-brand-navy text-xs font-bold text-brand-navy cursor-pointer transition">
                          <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{uploaded ? 'Replace' : 'Upload'}</span>
                          <input
                            type="file"
                            accept="image/*,.pdf,application/pdf"
                            onChange={(e) => handleDocumentUpload(doc.key, e)}
                            className="sr-only"
                          />
                        </label>
                        {uploaded && (
                          <button
                            type="button"
                            onClick={() => handleRemoveDocument(doc.key)}
                            className="p-2 rounded-xl bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer"
                            aria-label={`Remove ${doc.label}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </fieldset>

            {/* Section 6: Signatures & Declaration */}
            <fieldset className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <legend className="text-sm font-black uppercase tracking-wider text-brand-navy px-1">
                6. Declaration &amp; Signatures
              </legend>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="adm-place" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Place <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="adm-place"
                    name="place"
                    type="text"
                    required
                    value={formData.place}
                    onChange={(e) => handleInputChange('place', e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="adm-stuSig" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Student Signature (Full Name) <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="adm-stuSig"
                    name="studentSignatureName"
                    type="text"
                    required
                    value={formData.studentSignatureName}
                    onChange={(e) => handleInputChange('studentSignatureName', e.target.value)}
                    placeholder="Type student full name"
                    className={`${inputClass} font-serif italic font-bold text-brand-navy`}
                  />
                </div>

                <div>
                  <label htmlFor="adm-parSig" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Parent / Guardian Signature <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="adm-parSig"
                    name="parentSignatureName"
                    type="text"
                    required
                    value={formData.parentSignatureName}
                    onChange={(e) => handleInputChange('parentSignatureName', e.target.value)}
                    placeholder="Type parent full name"
                    className={`${inputClass} font-serif italic font-bold text-brand-navy`}
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 cursor-pointer pt-2 border-t border-slate-200">
                <input
                  type="checkbox"
                  checked={formData.declarationAccepted}
                  onChange={(e) => handleInputChange('declarationAccepted', e.target.checked)}
                  className="mt-0.5 rounded accent-brand-navy w-4 h-4"
                />
                <span className="text-xs text-slate-700 leading-relaxed">
                  <strong>Declaration:</strong> I have read the Terms &amp; Conditions of RankersPath and various policies of the Institute as mentioned in the Prospectus &amp; promise to abide by the same.
                </span>
              </label>
            </fieldset>

            {errorMessage && (
              <div role="alert" className="p-3.5 bg-red-50 border border-red-200 text-red-700 text-xs font-bold rounded-xl flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
              <p className="text-xs text-slate-500 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                <span>Documents attached: {uploadedDocsCount + (formData.photoUrl ? 1 : 0)} &bull; Printout NOT required to submit</span>
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => openOfflineSheetAndPrint('fill', false)}
                  className="bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 px-4 py-3.5 rounded-xl font-bold text-xs transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Printer className="w-4 h-4 text-slate-600" aria-hidden="true" />
                  <span>Preview Printable Copy</span>
                </button>

                <button
                  type="submit"
                  disabled={submitting}
                  className="bg-brand-navy hover:bg-[#081533] text-white px-7 py-3.5 rounded-xl font-black text-sm uppercase tracking-wider shadow-lg transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {submitting ? (
                    <span>Submitting Application...</span>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-brand-yellow" aria-hidden="true" />
                      <span>Submit Without Print</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        </div>

        {/* Submission Success Modal */}
        {submitSuccess && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="adm-success-title"
              className="bg-white rounded-3xl shadow-2xl max-w-lg w-full p-6 sm:p-8 text-center border border-slate-200"
            >
              <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle2 className="w-10 h-10" aria-hidden="true" />
              </div>

              <span className="text-xs font-black uppercase tracking-wider text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full">
                Admission Form Submitted
              </span>

              <h2 id="adm-success-title" className="text-2xl font-black text-brand-navy mt-3 mb-1">
                Congratulations, {submitSuccess.firstName}!
              </h2>
              <p className="text-xs text-slate-600 mb-6 leading-relaxed">
                Your online admission form for <strong>{submitSuccess.stream} ({submitSuccess.targetClass})</strong> has been submitted directly to Admin — <strong>no printout is required</strong>. After Admin approval, your Student Portal ID &amp; password will be sent to your email (<strong className="font-mono text-slate-800">{submitSuccess.email || formData.email || 'provided email'}</strong>).
              </p>

              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-left space-y-2 mb-6 text-xs">
                <div className="flex justify-between items-center py-1 border-b border-slate-200">
                  <span className="text-slate-500">Application Number:</span>
                  <span className="font-mono font-black text-brand-navy text-sm tracking-wider">
                    {submitSuccess.applicationNo}
                  </span>
                </div>
                <div className="flex justify-between items-center py-1 border-b border-slate-200">
                  <span className="text-slate-500">Student Name:</span>
                  <span className="font-bold text-slate-800">
                    {submitSuccess.firstName} {submitSuccess.lastName}
                  </span>
                </div>
                <div className="flex justify-between items-center py-1 border-b border-slate-200">
                  <span className="text-slate-500">Target Course:</span>
                  <span className="font-bold text-slate-800">
                    {submitSuccess.stream} &bull; {submitSuccess.targetClass}
                  </span>
                </div>
                <div className="flex justify-between items-center py-1 border-b border-slate-200">
                  <span className="text-slate-500">Registered Mobile:</span>
                  <span className="font-bold text-slate-800">
                    {submitSuccess.studentMobile || submitSuccess.parentMobile}
                  </span>
                </div>
                <div className="flex justify-between items-center py-1 border-b border-slate-200">
                  <span className="text-slate-500">Registered Email:</span>
                  <span className="font-bold text-slate-800 break-all">
                    {submitSuccess.email || formData.email || '—'}
                  </span>
                </div>
                <div className="flex justify-between items-center py-1">
                  <span className="text-slate-500">Centre:</span>
                  <span className="font-bold text-slate-800">Vijay Nagar Main Campus, Indore</span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSubmitSuccess(null);
                    onBack();
                  }}
                  className="flex-1 py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-black text-xs transition shadow-md cursor-pointer"
                >
                  Done (Continue Without Print)
                </button>

                <button
                  type="button"
                  onClick={() => openOfflineSheetAndPrint('fill', true)}
                  className="flex-1 py-3 px-4 bg-slate-100 hover:bg-slate-200 text-brand-navy rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Printer className="w-4 h-4 text-brand-navy" aria-hidden="true" />
                  <span>Optional: Print / Save PDF</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ============================================================================
  // MODE 3: OFFICIAL 2-PAGE PRINTABLE PAPER FORM (Unchanged Design, New Logo)
  // ============================================================================
  return (
    <div className={`${isModal ? 'bg-slate-100 text-slate-800 p-4 sm:p-6' : 'min-h-screen bg-slate-100 text-slate-800 py-6 sm:py-10'} print:p-0 print:bg-white`}>
      {/* Top Floating Control Bar (Hidden on print) */}
      <div className="max-w-5xl mx-auto px-4 mb-6 print:hidden">
        <div className="bg-white rounded-2xl shadow-md border border-slate-200/80 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setActiveMode('hub')}
              className="flex items-center gap-1.5 text-xs font-black uppercase text-brand-navy bg-slate-100 hover:bg-slate-200 px-3 py-2 rounded-xl transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Admission Options</span>
            </button>
            <div className="hidden md:block border-l border-slate-200 pl-3">
              <h1 className="text-base font-black text-brand-navy">Official Offline / Printable Admission Form</h1>
              <p className="text-xs text-slate-500">2-Page A4 Official Sheet &bull; Ready to Print or Save as PDF</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!submitSuccess && (
              <button
                type="button"
                onClick={() => setActiveMode('online')}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Fill &amp; Submit Online (No Print)</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => openOfflineSheetAndPrint('print-blank', true)}
              className="px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-bold rounded-xl transition flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-slate-600" />
              <span>Print Blank Form</span>
            </button>

            <button
              type="button"
              onClick={() => openOfflineSheetAndPrint('fill', true)}
              className="px-3.5 py-2 bg-brand-navy hover:bg-[#081533] text-white text-xs font-bold rounded-xl transition flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-brand-yellow" />
              <span>Print / Download PDF</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Form Paper Container (Page 1: Admission Form) */}
      <div className="max-w-5xl mx-auto bg-white shadow-2xl rounded-2xl border border-slate-300 overflow-hidden print:shadow-none print:border-none print:rounded-none">
        {/* Printable Paper Canvas: Page 1 */}
        <div className="p-6 sm:p-10 border-b-4 border-dashed border-slate-300 print:p-6 print:border-b-0 print:break-after-page">
          {/* Header Top Meta */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm font-semibold border-b pb-3 mb-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-slate-600">Registration No.:</span>
                <span className="font-mono font-bold text-brand-navy tracking-wider">
                  {formMode === 'print-blank' ? '....................................' : (submitSuccess?.applicationNo || 'To be allotted by Office')}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-slate-600">Receipt No.:</span>
                <span className="font-mono font-bold text-brand-navy tracking-wider">
                  {formMode === 'print-blank' ? '....................................' : (submitSuccess?.receiptNo || '....................................')}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-slate-600">Date:</span>
              <div className="flex gap-1 font-mono font-bold">
                {formMode === 'print-blank' || !formData.date
                  ? ['D', 'D', 'M', 'M', 'Y', 'Y', 'Y', 'Y'].map((ch, idx) => (
                      <span
                        key={idx}
                        className="w-6 h-7 border border-slate-400 flex items-center justify-center text-xs bg-slate-50 text-slate-400"
                      >
                        {ch}
                      </span>
                    ))
                  : formData.date.replace(/-/g, '').split('').map((ch, idx) => (
                      <span
                        key={idx}
                        className="w-6 h-7 border border-slate-400 flex items-center justify-center text-xs bg-white text-brand-navy font-black"
                      >
                        {ch}
                      </span>
                    ))}
              </div>
            </div>
          </div>

          {/* Institute Header Info with New Official Logo & Photo Box */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center pb-4 mb-4 border-b">
            <div className="md:col-span-4 text-xs leading-relaxed text-slate-700">
              <p className="font-bold text-slate-900">To,</p>
              <p className="font-bold text-slate-900">The Directors</p>
              <p className="font-black text-brand-navy">RankersPath</p>
              <p>HQ City walk block A, 129, Sch. no. 54,</p>
              <p>near Satya Sai Square, Vijay Nagar, Indore</p>
              <p className="font-semibold text-slate-900 mt-1">Helpline: +91 9131435511 / 7974546310</p>
            </div>

            <div className="md:col-span-5 flex flex-col items-center justify-center text-center">
              <BrandHeaderMark className="h-12 sm:h-14 w-auto mb-1" />
              <p className="text-[11px] font-bold text-brand-navy uppercase tracking-widest mt-1">
                Safalta Ka Sankalp &bull; Indore (M.P.)
              </p>
            </div>

            <div className="md:col-span-3 flex justify-center md:justify-end">
              <div className="w-32 h-40 border-2 border-dashed border-slate-400 rounded-lg flex flex-col items-center justify-center text-center p-2 bg-slate-50 overflow-hidden">
                {formData.photoUrl && formMode !== 'print-blank' ? (
                  <img src={formData.photoUrl} alt="Student" className="w-full h-full object-cover rounded" />
                ) : (
                  <>
                    <User className="w-8 h-8 text-slate-300 mb-1" />
                    <span className="text-[9px] font-semibold text-slate-500 leading-tight">
                      Affix your recent passport size colour photograph here
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Form Title Banner */}
          <div className="bg-[#009FE3] text-white py-2 px-4 rounded text-center mb-5 shadow-sm">
            <h2 className="text-sm sm:text-base md:text-lg font-black tracking-wider uppercase">
              ADMISSION FORM FOR NEET UG 2026-27 &bull; IIT JEE 2026-27
            </h2>
          </div>

          {/* 1. COURSE APPLIED FOR */}
          <div className="mb-6 p-4 bg-sky-50/50 rounded-xl border border-sky-100">
            <div className="text-xs font-black uppercase text-brand-navy mb-3 flex items-center justify-between">
              <span>COURSE APPLIED FOR:</span>
              <span className="text-[11px] font-normal text-slate-500">
                (Please mark [&#10003;] against the course you wish to apply)
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                {
                  stream: 'NEET',
                  title: 'NEET (Medical)',
                  badge: 'UG',
                  badgeCls: 'bg-red-100 text-red-700',
                  opts: [
                    { label: 'XI studying', value: 'XI studying' },
                    { label: 'XII studying', value: 'XII studying' },
                    { label: 'XII Passed (Dropper)', value: 'XII Passed' }
                  ]
                },
                {
                  stream: 'IIT/JEE',
                  title: 'IIT / JEE (Engg)',
                  badge: 'Main + Adv',
                  badgeCls: 'bg-amber-100 text-amber-800',
                  opts: [
                    { label: 'XI studying', value: 'XI studying' },
                    { label: 'XII studying', value: 'XII studying' },
                    { label: 'XII Passed (Dropper)', value: 'XII Passed' }
                  ]
                },
                {
                  stream: 'Other Classes',
                  title: 'Other Classes (PNCF)',
                  badge: 'Foundation',
                  badgeCls: 'bg-emerald-100 text-emerald-800',
                  opts: [
                    { label: '9th Class Foundation', value: '9th' },
                    { label: '10th Class Foundation', value: '10th' }
                  ]
                }
              ].map((blk) => (
                <div key={blk.stream} className="border border-sky-200 bg-white rounded-lg p-3">
                  <div className="text-xs font-black text-brand-navy mb-2 pb-1 border-b border-sky-100 flex items-center justify-between">
                    <span>{blk.title}</span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${blk.badgeCls}`}>{blk.badge}</span>
                  </div>
                  <div className="space-y-2 text-xs">
                    {blk.opts.map((opt) => {
                      const isSel =
                        formMode !== 'print-blank' &&
                        formData.stream === blk.stream &&
                        formData.targetClass === opt.value;
                      return (
                        <div key={opt.value} className="flex items-center gap-2 p-1 text-slate-700">
                          <span className="w-4 h-4 border border-slate-400 rounded-xs inline-flex items-center justify-center text-[10px] font-black text-brand-navy">
                            {isSel ? '✓' : ''}
                          </span>
                          <span className={isSel ? 'font-bold text-brand-navy' : ''}>{opt.label}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="text-xs italic text-slate-600 mb-5 bg-slate-50 p-3 rounded-lg border border-slate-200 leading-relaxed">
            <p className="font-semibold text-slate-800 not-italic mb-1">Respected Sir,</p>
            I want to take admission in your esteemed Institute for the Program Course in Medical/Engineering Stream marked (&#10003;) in the box above. I have read the &apos;Terms &amp; Conditions&apos; of the Institute given overleaf and agree to abide by the same. My particulars are given below:
          </div>

          <div className="space-y-5">
            {/* Personal Details */}
            <div className="border border-slate-300 rounded-xl p-4 bg-white">
              <div className="flex flex-wrap items-center justify-between pb-2 mb-3 border-b border-slate-200">
                <span className="text-xs font-black uppercase text-brand-navy tracking-wider">Personal Details</span>
                <span className="text-[10px] font-semibold text-slate-500 italic">
                  (Fill in CAPITAL LETTERS only)
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                {[
                  ['First Name*', formData.firstName],
                  ['Last Name*', formData.lastName],
                  ["Father's / Guardian's Name*", formData.fatherName],
                  ["Mother's Name", formData.motherName],
                  ['Father Occupation', formData.fatherOccupation],
                  ['Mother Occupation', formData.motherOccupation],
                  ['Date of Birth*', formData.dob],
                  ['Gender*', formData.gender],
                  ['Blood Group', formData.bloodGroup],
                  ['Category*', formData.category],
                  ['Nationality', formData.nationality],
                  ['Aadhar Number', formData.aadharNo]
                ].map(([lbl, val]) => (
                  <div key={lbl} className="border-b border-slate-200 pb-1.5">
                    <span className="block text-[10px] font-bold text-slate-500">{lbl}</span>
                    <span className="font-bold text-slate-900 min-h-[16px] block">
                      {formMode === 'print-blank' ? '' : val || '—'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Correspondence Address */}
            <div className="border border-slate-300 rounded-xl p-4 bg-white">
              <div className="pb-2 mb-3 border-b border-slate-200">
                <span className="text-xs font-black uppercase text-brand-navy tracking-wider">
                  Correspondence Address
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div className="col-span-2 sm:col-span-3 border-b border-slate-200 pb-1.5">
                  <span className="block text-[10px] font-bold text-slate-500">Postal Address*</span>
                  <span className="font-semibold text-slate-900 min-h-[16px] block">
                    {formMode === 'print-blank' ? '' : formData.address || '—'}
                  </span>
                </div>
                {[
                  ['City*', formData.city],
                  ['State*', formData.state],
                  ['PIN Code*', formData.pin],
                  ['Mobile (Parent)*', formData.parentMobile],
                  ['Mobile (Student)', formData.studentMobile],
                  ['E-Mail ID*', formData.email],
                  ['Phone (Residence)', formData.phoneResidence],
                  ['Phone (Office)', formData.phoneOffice],
                  ['WhatsApp / Social ID', formData.facebookId]
                ].map(([lbl, val]) => (
                  <div key={lbl} className="border-b border-slate-200 pb-1.5">
                    <span className="block text-[10px] font-bold text-slate-500">{lbl}</span>
                    <span className="font-bold text-slate-900 min-h-[16px] block">
                      {formMode === 'print-blank' ? '' : val || '—'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Education Details */}
            <div className="border border-slate-300 rounded-xl p-4 bg-white">
              <div className="pb-2 mb-3 border-b border-slate-200 flex justify-between">
                <span className="text-xs font-black uppercase text-brand-navy tracking-wider">Education Details</span>
                <span className="text-[10px] text-slate-500 italic">
                  (Attach self-attested photocopy of last qualifying marksheet)
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                {[
                  ['Class Category', formData.studentClassCategory],
                  ['School / College', formData.schoolName],
                  ['Exam Board', formData.examBoard],
                  ['Scholarship Tier', formData.scholarshipEligibility],
                  ['X Board Marks (%)', formData.marksX],
                  ['XII Board Marks (%)', formData.marksXII],
                  ['Science Grade (X)', formData.gradeScience],
                  ['Maths Grade (X)', formData.gradeMaths],
                  ['Referral Source', formData.source]
                ].map(([lbl, val]) => (
                  <div key={lbl} className="border-b border-slate-200 pb-1.5">
                    <span className="block text-[10px] font-bold text-slate-500">{lbl}</span>
                    <span className="font-bold text-slate-900 min-h-[16px] block">
                      {formMode === 'print-blank' ? '' : val || '—'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Signatures */}
            <div className="border border-slate-300 rounded-xl p-4 bg-slate-50/70 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs items-end pt-6">
              <div>
                <div className="border-b border-slate-400 pb-1 font-bold text-slate-900 min-h-[20px]">
                  {formMode === 'print-blank' ? '' : formData.place}
                </div>
                <span className="text-[11px] font-bold text-slate-600">Place &amp; Date</span>
              </div>
              <div className="text-center">
                <div className="border-b border-slate-400 pb-1 font-serif italic text-brand-navy font-bold min-h-[20px]">
                  {formMode === 'print-blank' ? '' : formData.studentSignatureName}
                </div>
                <span className="text-[11px] font-bold text-slate-600">Student Signature*</span>
              </div>
              <div className="text-center">
                <div className="border-b border-slate-400 pb-1 font-serif italic text-brand-navy font-bold min-h-[20px]">
                  {formMode === 'print-blank' ? '' : formData.parentSignatureName}
                </div>
                <span className="text-[11px] font-bold text-slate-600">Parent / Guardian Signature*</span>
              </div>
            </div>
          </div>
        </div>

        {/* Printable Paper Canvas: Page 2 (Terms & Conditions, Checklist, Office Use) */}
        <div className="p-6 sm:p-10 bg-white print:p-6">
          <div className="border-b-2 border-slate-800 pb-3 mb-4 flex items-center justify-between">
            <h3 className="text-base font-black uppercase text-brand-navy tracking-wide">
              Terms &amp; Conditions &bull; RankersPath Indore
            </h3>
            <span className="text-xs font-semibold text-slate-500 uppercase">Page 2 of 2</span>
          </div>

          {/* For Office Use Only Box */}
          <div className="border-2 border-slate-400 rounded-lg p-3 mb-6 bg-slate-50/50 text-[11px]">
            <div className="flex items-center justify-between font-bold border-b border-slate-300 pb-1 mb-2">
              <span className="uppercase text-brand-navy">For Office Use Only</span>
              <span className="italic text-[10px] text-slate-500">(Please tick &#10003; the relevant box)</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>Category of Provided: <span className="font-mono">________ %</span></div>
              <div>Demand Draft No.: <span className="font-mono">________________</span></div>
              <div>Amount (₹): <span className="font-mono">________________</span></div>
              <div>Drawn on: <span className="font-mono">________________</span></div>
              <div>Registration No.: <span className="font-mono">________________</span></div>
              <div>Office Receipt No.: <span className="font-mono">________________</span></div>
              <div>Receipt Date: <span className="font-mono">________________</span></div>
              <div>Centre: <span className="font-mono">Vijay Nagar Main Campus, Indore</span></div>
            </div>

            <div className="mt-2 pt-2 border-t border-slate-200 flex flex-wrap items-center gap-4">
              <span>Fee Paid: [ ] Lumpsum &nbsp; [ ] Instalment</span>
              <span>1st Instalment: ________</span>
              <span>2nd Instalment: ________</span>
              <span>Counsellor: ________________</span>
            </div>
          </div>

          {/* 19 Points Official Terms & Conditions */}
          <div className="text-[10px] sm:text-[11px] leading-relaxed text-slate-700 grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2 mb-6">
            <p><strong>1.</strong> Incomplete forms shall not be considered under any circumstances.</p>
            <p><strong>2.</strong> If there is any pendency in admission form, it will be rejected.</p>
            <p><strong>3.</strong> The duly filled Admission Form should be sent to the Registered Office or submitted to the nearest centre.</p>
            <p><strong>4.</strong> It is compulsory to attach a self-attested photocopy of the mark-sheet of the last qualifying Exam. (X or XII).</p>
            <p><strong>5.</strong> It is compulsory for students to paste a recent passport size colour photograph in the space provided and also staple two extra colour photographs with the Admission Form.</p>
            <p><strong>6.</strong> Institute reserves the right to use the single/group photograph(s) for publicity in case the student(s) secures position/rank or succeeds in Medical/Engineering Entrance Exams.</p>
            <p><strong>7.</strong> Students enrolled in RankersPath Medical/Engineering Course will have to provide photocopy of Admit Card of JEE (Main &amp; Advanced) and other Engineering Entrance Exams or NEET Exam as soon as they receive their admit cards from the examining body.</p>
            <p><strong>8.</strong> Refund &amp; Transfer Policy will be applicable as per Institute Policy.</p>
            <p><strong>9.</strong> It is for the student to see whether he/she is eligible for a certain Medical/Engineering Entrance Exam or not. The Institute does not hold itself responsible if the student&apos;s admission form cannot be forwarded or is rejected by the examination body on any ground whatsoever.</p>
            <p><strong>10.</strong> The responsibility of getting the admission form forwarded to the examining body is that of the student himself/herself or that of the parents/guardian.</p>
            <p><strong>11.</strong> In case of school tie-up, School Principal / Signing Authority / Parents will be treated as Guardian.</p>
            <p><strong>12.</strong> If the study material provided to the student is lost/misplaced once delivered at the correspondence address, a duplicate book can be obtained against payment of ₹500 per book (including GST) through DD/Cheque/Online/Card.</p>
            <p><strong>13.</strong> If the dispatch is returned due to change of address / door locked / non-availability of addressee, courier/postage charges of ₹500 will be charged for re-dispatch.</p>
            <p><strong>14.</strong> For change of Exam Mode and Centre, ₹1000 (for each change) will be charged. Mode and Centre can be changed once in a session.</p>
            <p><strong>15.</strong> If at any point the Central Government increases GST (currently 18%), the extra amount will be borne by the students from the date of enforcement of the act by the govt.</p>
            <p><strong>16.</strong> RankersPath reserves the right to make any alteration in its programs/venue/timing without prior notice. The Director&apos;s decision will be final and binding on students and parents.</p>
            <p><strong>17.</strong> The Examination Centre of any place can be changed as per the requirement/need of the company without any prior notice to the students/parents.</p>
            <p><strong>18.</strong> Do Not Disturb (DND): REPL may contact users via SMS, WhatsApp, email and call to give notifications on various important updates. Therefore, user holds seat even in case the users mobile number is registered with Do not (DND) database.</p>
            <p className="md:col-span-2">
              <strong>19.</strong> In case of any dispute or difference between you and Institute regarding the interpretation of these terms and conditions, non-payment of any claim or any dispute arising out of or in pursuant to these terms and conditions, the same shall be referred to sole Arbitrator who shall be appointed by Managing Director of RankersPath Indore. The proceedings shall be conducted at Indore under the provisions of Arbitration &amp; Conciliation Act and the Courts at Indore only shall have the jurisdiction.
            </p>
          </div>

          {/* Checklist Box */}
          <div className="border border-slate-300 rounded-lg p-3 bg-slate-50 text-[11px] mb-6">
            <h4 className="font-black text-brand-navy uppercase mb-2">*Checklist (Please verify documents attached):</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-700">
              <div className="flex items-center gap-2">[ &#10003; ] Three recent passport size colour Photographs (latest).</div>
              <div className="flex items-center gap-2">[ &#10003; ] Photocopy of self-attested mark-sheet of last qualifying Exam. (X or XII).</div>
              <div className="flex items-center gap-2">[ &#10003; ] DD in favour of &apos;RankersPath&apos; payable at Indore (or Online Slip).</div>
              <div className="flex items-center gap-2">[ &#10003; ] Attach proof of Scholarship along with Admission Form.</div>
              <div className="flex items-center gap-2">[ &#10003; ] Provide E-Mail ID &amp; Mobile no. for sending Information / SMS.</div>
              <div className="flex items-center gap-2">[ &#10003; ] Compulsory for Parents/Guardian and student to sign Terms &amp; Conditions.</div>
            </div>
          </div>

          {/* Page 2 Signatures */}
          <div className="flex items-center justify-between pt-6 border-t border-slate-300 text-xs text-slate-800">
            <div className="text-center">
              <div className="w-48 border-b-2 border-slate-400 pb-1 mb-1 font-serif italic text-brand-navy">
                {formMode === 'print-blank' ? '...........................................' : formData.parentSignatureName || '...........................................'}
              </div>
              <span className="font-bold">Signature of the Parents/Guardian*</span>
            </div>

            <div className="text-center">
              <div className="w-48 border-b-2 border-slate-400 pb-1 mb-1 font-serif italic text-brand-navy">
                {formMode === 'print-blank' ? '...........................................' : formData.studentSignatureName || '...........................................'}
              </div>
              <span className="font-bold">Signature of the Student*</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
