import React, { useState, useEffect } from 'react';
import {
  FileSpreadsheet,
  Download,
  Search,
  Filter,
  RefreshCw,
  CheckCircle2,
  Clock,
  AlertCircle,
  Eye,
  Trash2,
  Edit3,
  Printer,
  X,
  User,
  Phone,
  Mail,
  MapPin,
  Calendar,
  Building,
  GraduationCap,
  Award,
  DollarSign,
  Key,
  Copy,
  Check,
  Share2,
  Send,
  UserPlus
} from 'lucide-react';
import { adminApi, PUBLIC_PORTAL_URL } from '../services/adminApi';
import { getClassesForBatch, normalizeClassForBatch } from '../utils/batchOptions';
import {
  ADMISSION_SOURCE_OPTIONS,
  getSourceMeta,
  formatCandidateForCopy,
  copyTextToClipboard,
} from '../utils/attributionUtils';

export default function AdmissionsDesk() {
  const [admissions, setAdmissions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [streamFilter, setStreamFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sourceFilter, setSourceFilter] = useState('ALL');
  const [copiedRowId, setCopiedRowId] = useState(null);
  
  // Selected Application for Modal
  const [selectedAdm, setSelectedAdm] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [savingOffice, setSavingOffice] = useState(false);

  // Student Credentials Modal State (Rankers@XXXX)
  const [credentialModalOpen, setCredentialModalOpen] = useState(false);
  const [generatedCreds, setGeneratedCreds] = useState(null);
  const [generatingCreds, setGeneratingCreds] = useState(false);
  const [copiedField, setCopiedField] = useState(null);
  const [credEmail, setCredEmail] = useState('');
  const [credSendingEmail, setCredSendingEmail] = useState(false);
  const [credEmailFeedback, setCredEmailFeedback] = useState(null);

  // Offline / Walk-In In-Person Admission Modal State
  const initialOfflineForm = {
    firstName: '',
    lastName: '',
    studentMobile: '',
    parentMobile: '',
    email: '',
    fatherName: '',
    dob: '',
    gender: 'Male',
    stream: 'NEET',
    targetClass: 'Class 11',
    schoolName: '',
    city: 'Indore',
    address: '',
    scholarshipEligibility: '0%',
    admissionSource: 'AUTO',
    centre: 'Vijay Nagar Main Campus',
    counsellorName: '',
    receiptNo: '',
    feePaymentMode: 'Instalment',
    amount: '',
    officeRemarks: 'Offline in-person walk-in admission at Vijay Nagar Centre.',
    approveImmediately: true
  };
  const [offlineModalOpen, setOfflineModalOpen] = useState(false);
  const [offlineForm, setOfflineForm] = useState(initialOfflineForm);
  const [creatingOffline, setCreatingOffline] = useState(false);
  const [offlineError, setOfflineError] = useState('');

  const [officeForm, setOfficeForm] = useState({
    status: 'PENDING',
    admissionSource: 'DIRECT',
    email: '',
    registrationNo: '',
    receiptNo: '',
    centre: 'Vijay Nagar Main Campus',
    counsellorName: '',
    promotionsExecutive: '',
    feePaymentMode: 'Instalment',
    amount: '',
    drawnOn: '',
    demandDraftNo: '',
    instalment1Paid: '',
    instalment2Paid: '',
    instalment3Paid: '',
    officeRemarks: ''
  });

  // Load Admissions
  useEffect(() => {
    loadAdmissions();
  }, [streamFilter, statusFilter, sourceFilter]);

  const loadAdmissions = async () => {
    setLoading(true);
    try {
      const res = await adminApi.getAdmissions({
        stream: streamFilter,
        status: statusFilter,
        source: sourceFilter,
        search: searchTerm
      });
      if (res && res.data) {
        setAdmissions(res.data);
      }
    } catch (err) {
      console.error('Failed to load admissions:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadAdmissions();
  };

  const handleOpenOfflineModal = () => {
    setOfflineForm(initialOfflineForm);
    setOfflineError('');
    setOfflineModalOpen(true);
  };

  const handleCreateOfflineAdmission = async (e) => {
    e.preventDefault();
    setOfflineError('');
    if (!offlineForm.firstName.trim()) {
      setOfflineError('Student First Name is required.');
      return;
    }
    if (!offlineForm.studentMobile.trim() && !offlineForm.parentMobile.trim()) {
      setOfflineError('Student or Parent Mobile Number is required.');
      return;
    }
    if (!offlineForm.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(offlineForm.email.trim())) {
      setOfflineError('Valid Student Email ID is mandatory so login credentials can be created.');
      return;
    }

    setCreatingOffline(true);
    try {
      const res = await adminApi.createOfflineAdmission({
        ...offlineForm,
        portalUrl: `${PUBLIC_PORTAL_URL}/`
      });
      if (res && res.success) {
        setOfflineModalOpen(false);
        await loadAdmissions();
        if (res.generatedCredentials) {
          setGeneratedCreds(res.generatedCredentials);
          setCredEmail(res.generatedCredentials.email || offlineForm.email.trim());
          setCredEmailFeedback(
            res.generatedCredentials.emailStatusMessage
              ? { sent: res.generatedCredentials.emailSent, message: res.generatedCredentials.emailStatusMessage }
              : null
          );
          setCredentialModalOpen(true);
        } else {
          alert('Offline admission saved successfully!');
        }
      } else {
        setOfflineError(res?.message || 'Failed to save offline admission.');
      }
    } catch (err) {
      setOfflineError(err.message || 'Network error while saving admission.');
    } finally {
      setCreatingOffline(false);
    }
  };

  // Open Full Detail Modal
  const handleOpenDetailModal = (adm) => {
    setSelectedAdm(adm);
    setOfficeForm({
      status: adm.status || 'PENDING',
      admissionSource: adm.admissionSource || adm.detectedExamSource || 'DIRECT',
      email: adm.email || '',
      registrationNo: adm.registrationNo || '',
      receiptNo: adm.receiptNo || '',
      centre: adm.centre || 'Vijay Nagar Main Campus',
      counsellorName: adm.counsellorName || '',
      promotionsExecutive: adm.promotionsExecutive || '',
      feePaymentMode: adm.feePaymentMode || 'Instalment',
      amount: adm.amount || '',
      drawnOn: adm.drawnOn || '',
      demandDraftNo: adm.demandDraftNo || '',
      instalment1Paid: adm.instalment1Paid || '',
      instalment2Paid: adm.instalment2Paid || '',
      instalment3Paid: adm.instalment3Paid || '',
      officeRemarks: adm.officeRemarks || ''
    });
    setIsModalOpen(true);
  };

  // Copy Admission Summary
  const handleCopyAdmission = async (adm) => {
    const record = {
      ...adm,
      studentName: `${adm.firstName || ''} ${adm.lastName || ''}`.trim() || adm.studentName,
      mobile: adm.studentMobile || adm.mobile,
      rollNumber: adm.applicationNo || adm.registrationNo,
      isEnrolled: Boolean(adm.studentId || adm.status === 'APPROVED' || adm.status === 'FEE_PAID'),
      enrollmentSource: adm.admissionSource || adm.detectedExamSource || 'DIRECT',
    };
    const ok = await copyTextToClipboard(formatCandidateForCopy(record, 'Admission'));
    if (ok) {
      setCopiedRowId(adm.id);
      setTimeout(() => setCopiedRowId((prev) => (prev === adm.id ? null : prev)), 1800);
    }
  };

  // Save Office Processing Details
  const handleSaveOfficeDetails = async (e) => {
    e.preventDefault();
    if (!selectedAdm) return;
    setSavingOffice(true);
    try {
      const res = await adminApi.updateAdmission(selectedAdm.id, {
        ...officeForm,
        portalUrl: `${PUBLIC_PORTAL_URL}/`
      });
      if (res && res.success) {
        const updatedRecord = res.data ? { ...selectedAdm, ...officeForm, ...res.data } : { ...selectedAdm, ...officeForm };
        setAdmissions(prev =>
          prev.map(item => item.id === selectedAdm.id ? updatedRecord : item)
        );
        setSelectedAdm(updatedRecord);
        setIsModalOpen(false);
        if (res.generatedCredentials) {
          setGeneratedCreds(res.generatedCredentials);
          setCredEmail(res.generatedCredentials.email || updatedRecord.email || '');
          setCredEmailFeedback(
            res.generatedCredentials.email
              ? {
                  sent: Boolean(res.generatedCredentials.emailSent),
                  message: res.generatedCredentials.emailStatusMessage || 'Credentials generated!'
                }
              : null
          );
          setCredentialModalOpen(true);
        }
      } else {
        alert(res?.message || 'Error updating record');
      }
    } catch (err) {
      alert(err.message || 'Error saving details');
    } finally {
      setSavingOffice(false);
    }
  };

  // Quick Status Update (Auto-creates & emails credentials when set to APPROVED)
  const handleQuickStatusChange = async (id, newStatus) => {
    try {
      const res = await adminApi.updateAdmission(id, {
        status: newStatus,
        portalUrl: `${PUBLIC_PORTAL_URL}/`
      });
      if (res && res.success) {
        setAdmissions(prev =>
          prev.map(item =>
            item.id === id
              ? { ...item, ...(res.data || {}), status: newStatus }
              : item
          )
        );
        if (res.generatedCredentials) {
          setGeneratedCreds(res.generatedCredentials);
          setCredEmail(res.generatedCredentials.email || '');
          setCredEmailFeedback(
            res.generatedCredentials.email
              ? {
                  sent: Boolean(res.generatedCredentials.emailSent),
                  message: res.generatedCredentials.emailStatusMessage || 'Credentials generated!'
                }
              : null
          );
          setCredentialModalOpen(true);
        }
      } else {
        alert(res?.message || 'Failed to update status');
      }
    } catch (err) {
      console.error('Quick status update failed:', err);
    }
  };

  // Generate Student Credentials (Rankers@XXXXX + 8-Digit Random Password)
  const handleGenerateCredentials = async (adm, regeneratePassword = false) => {
    if (adm.studentId && !regeneratePassword) {
      setGeneratedCreds({
        admissionId: adm.id,
        applicationNo: adm.applicationNo,
        studentId: adm.studentId,
        password: adm.studentPassword || 'Updated by Student (click Regenerate for new random password)',
        studentName: `${adm.firstName} ${adm.lastName}`.trim(),
        mobile: adm.studentMobile || adm.parentMobile,
        email: adm.email || '',
        stream: adm.stream,
        targetClass: adm.targetClass,
        centre: adm.centre
      });
      setCredEmail(adm.email || '');
      setCredEmailFeedback(null);
      setCredentialModalOpen(true);
      return;
    }

    const studentFullName = `${adm.firstName} ${adm.lastName}`.trim();
    const confirmMsg = regeneratePassword
      ? `Generate a NEW 8-digit random numeric password for ${studentFullName} (${adm.studentId}) and send login details?`
      : `Approve & generate Student ID (Rankers@XXXXX) + 8-Digit Random Password for ${studentFullName}?`;
    if (!window.confirm(confirmMsg)) {
      return;
    }

    setGeneratingCreds(true);
    try {
      const res = await adminApi.generateStudentCredentials(adm.id, {
        email: (regeneratePassword ? credEmail : adm.email) || '',
        regeneratePassword,
        portalUrl: `${PUBLIC_PORTAL_URL}/`
      });
      if (res && res.success) {
        setGeneratedCreds(res.data);
        setCredEmail(res.data.email || adm.email || '');
        if (res.data.email) {
          setCredEmailFeedback({
            sent: Boolean(res.data.emailSent),
            message: res.data.emailStatusMessage || (res.data.emailSent ? `Details emailed to ${res.data.email}` : 'Email ready to send.')
          });
        } else {
          setCredEmailFeedback(null);
        }
        setCredentialModalOpen(true);
        // Update table list
        setAdmissions(prev => prev.map(item => item.id === adm.id ? {
          ...item,
          status: 'APPROVED',
          isEnrolled: true,
          email: res.data.email || item.email,
          studentId: res.data.studentId,
          studentPassword: res.data.password
        } : item));
        if (selectedAdm && selectedAdm.id === adm.id) {
          setSelectedAdm(prev => ({
            ...prev,
            status: 'APPROVED',
            isEnrolled: true,
            email: res.data.email || prev.email,
            studentId: res.data.studentId,
            studentPassword: res.data.password
          }));
        }
      } else {
        alert(res?.message || 'Failed to generate credentials');
      }
    } catch (err) {
      alert(err.message || 'Error generating credentials');
    } finally {
      setGeneratingCreds(false);
    }
  };

  const handleSendCredentialsToEmail = async () => {
    if (!generatedCreds?.admissionId) return;
    const cleanEmail = credEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setCredEmailFeedback({ sent: false, message: 'Please enter a valid student email address first.' });
      return;
    }

    setCredSendingEmail(true);
    try {
      const res = await adminApi.sendStudentCredentialsEmail(generatedCreds.admissionId, {
        email: cleanEmail,
        portalUrl: `${PUBLIC_PORTAL_URL}/`
      });
      if (!res?.success && String(res?.message || '').includes('API route not found')) {
        // Fallback: save email via updateAdmission if server hasn't restarted yet
        await adminApi.updateAdmission(generatedCreds.admissionId, { email: cleanEmail });
        setGeneratedCreds(prev => prev ? { ...prev, email: cleanEmail } : prev);
        setAdmissions(prev => prev.map(item => item.id === generatedCreds.admissionId ? { ...item, email: cleanEmail } : item));
        setCredEmailFeedback({
          sent: false,
          message: 'Email saved on record, but backend server needs restart (./run_all.sh) for direct Send Email. Use Email App below meanwhile.'
        });
        return;
      }
      const sent = Boolean(res?.data?.emailSent);
      setCredEmailFeedback({
        sent,
        message: res?.message || (sent ? `Details emailed to ${cleanEmail}` : 'Could not send via SMTP.')
      });
      if (res?.success) {
        setGeneratedCreds(prev => prev ? { ...prev, email: cleanEmail } : prev);
        setAdmissions(prev => prev.map(item => item.id === generatedCreds.admissionId ? { ...item, email: cleanEmail } : item));
        if (selectedAdm && selectedAdm.id === generatedCreds.admissionId) {
          setSelectedAdm(prev => ({ ...prev, email: cleanEmail }));
        }
      }
    } catch (err) {
      setCredEmailFeedback({ sent: false, message: err?.message || 'Failed sending email.' });
    } finally {
      setCredSendingEmail(false);
    }
  };

  const handleCopyText = (text, field) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  // Delete Admission Record
  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to permanently delete this admission record?')) return;
    try {
      const res = await adminApi.deleteAdmission(id);
      if (res && res.success) {
        setAdmissions(prev => prev.filter(item => item.id !== id));
      }
    } catch (err) {
      alert(err.message);
    }
  };

  // Excel / CSV Export with UTF-8 BOM
  const handleExportExcel = () => {
    if (admissions.length === 0) {
      alert('No admission records to export.');
      return;
    }

    const headers = [
      'Application No',
      'Submission Date',
      'Status',
      'Target Stream',
      'Target Class',
      'Student Name',
      'Gender',
      'Date of Birth',
      'Category',
      'Blood Group',
      'Aadhar No',
      'Father Name',
      'Mother Name',
      'Father Occupation',
      'Mother Occupation',
      'Student Mobile',
      'Parent Mobile',
      'Email ID',
      'Address',
      'City',
      'State',
      'PIN Code',
      'School / College',
      '10th Board Marks (%)',
      '12th Board Marks (%)',
      '10th Grade Science',
      '10th Grade Maths',
      'Board of Exam',
      'Scholarship Eligibility',
      'Admission Source',
      'How they knew RP',
      'Office Reg No',
      'Office Receipt No',
      'Centre',
      'Fee Mode',
      'Instalment 1 Paid',
      'Instalment 2 Paid',
      'Counsellor',
      'Promotions Exec',
      'Office Remarks'
    ];

    const escapeCsv = (str) => {
      const val = str !== undefined && str !== null ? String(str) : '';
      return `"${val.replace(/"/g, '""')}"`;
    };

    const rows = admissions.map(item => [
      item.applicationNo || '',
      (item.createdAt || '').slice(0, 10),
      item.status || 'PENDING',
      item.stream || '',
      item.targetClass || '',
      `${item.firstName || ''} ${item.lastName || ''}`.trim(),
      item.gender || '',
      item.dob || '',
      item.category || '',
      item.bloodGroup || '',
      item.aadharNo || '',
      item.fatherName || '',
      item.motherName || '',
      item.fatherOccupation || '',
      item.motherOccupation || '',
      item.studentMobile || '',
      item.parentMobile || '',
      item.email || '',
      item.address || '',
      item.city || '',
      item.state || '',
      item.pin || '',
      item.schoolName || '',
      item.marksX || '',
      item.marksXII || '',
      item.gradeScience || '',
      item.gradeMaths || '',
      item.examBoard || '',
      item.scholarshipEligibility || '',
      item.admissionSource || item.detectedExamSource || 'DIRECT',
      item.source || '',
      item.registrationNo || '',
      item.receiptNo || '',
      item.centre || '',
      item.feePaymentMode || '',
      item.instalment1Paid || '',
      item.instalment2Paid || '',
      item.counsellorName || '',
      item.promotionsExecutive || '',
      item.officeRemarks || ''
    ].map(escapeCsv).join(','));

    // Prepend UTF-8 BOM so Microsoft Excel opens it without character encoding issues
    const csvContent = '\uFEFF' + headers.map(h => `"${h}"`).join(',') + '\n' + rows.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const dateStr = new Date().toISOString().split('T')[0];
    link.setAttribute('download', `RankersPath_Admissions_${dateStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Filtered by Search
  const filteredAdmissions = admissions.filter(item => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    const full = `${item.firstName || ''} ${item.lastName || ''} ${item.applicationNo || ''} ${item.studentMobile || ''} ${item.parentMobile || ''} ${item.city || ''} ${item.registrationNo || ''} ${item.fatherName || ''}`.toLowerCase();
    return full.includes(q);
  });

  // Metric Computations
  const totalCount = admissions.length;
  const neetCount = admissions.filter(a => a.stream === 'NEET').length;
  const jeeCount = admissions.filter(a => a.stream === 'IIT/JEE').length;
  const pendingCount = admissions.filter(a => a.status === 'PENDING').length;
  const approvedCount = admissions.filter(a => a.status === 'APPROVED' || a.status === 'FEE_PAID').length;

  return (
    <div className="space-y-6">
      
      {/* 1. TOP METRICS CARDS */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        
        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-brand-navy/10 text-brand-navy flex items-center justify-center font-bold">
            <FileSpreadsheet className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Total Applications</span>
            <span className="text-2xl font-black text-slate-900">{totalCount}</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center font-bold">
            <GraduationCap className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">NEET Medical</span>
            <span className="text-2xl font-black text-slate-900">{neetCount}</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center font-bold">
            <Award className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">IIT-JEE Engg</span>
            <span className="text-2xl font-black text-slate-900">{jeeCount}</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-yellow-100 text-yellow-700 flex items-center justify-center font-bold">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Pending Review</span>
            <span className="text-2xl font-black text-yellow-700">{pendingCount}</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm flex items-center gap-3 col-span-2 sm:col-span-1">
          <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center font-bold">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Approved / Enrolled</span>
            <span className="text-2xl font-black text-emerald-600">{approvedCount}</span>
          </div>
        </div>

      </div>

      {/* 2. ACTION TOOLBAR & FILTERS */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        
        {/* Search */}
        <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by Name, App No, Phone, City..."
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-brand-yellow focus:bg-white"
          />
        </form>

        {/* Filter Drops */}
        <div className="flex flex-wrap items-center gap-3">
          
          {/* Stream Filter */}
          <select
            value={streamFilter}
            onChange={(e) => setStreamFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none"
          >
            <option value="ALL">All Streams</option>
            <option value="NEET">NEET (UG)</option>
            <option value="IIT/JEE">IIT / JEE</option>
            <option value="Other Classes">Foundation (9th/10th)</option>
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="VERIFIED">Verified</option>
            <option value="APPROVED">Approved</option>
            <option value="FEE_PAID">Fee Paid</option>
            <option value="REJECTED">Rejected</option>
          </select>

          {/* Admission Source Filter */}
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none"
          >
            <option value="ALL">All Sources</option>
            <option value="RSAT">Via RSAT</option>
            <option value="RANKEX">Via RANKEX</option>
            <option value="BOTH">RSAT + RANKEX</option>
            <option value="DIRECT">Direct / Normal</option>
          </select>

          {/* Refresh */}
          <button
            onClick={loadAdmissions}
            className="p-2 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-100 transition"
            title="Refresh List"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          {/* IN-PERSON / OFFLINE ADMISSION BUTTON */}
          <button
            type="button"
            onClick={handleOpenOfflineModal}
            className="px-4 py-2 bg-brand-navy hover:bg-slate-800 text-brand-yellow rounded-xl text-xs font-black uppercase tracking-wider transition shadow flex items-center gap-2 cursor-pointer"
            title="Create new Offline Walk-In Student Admission in person"
          >
            <UserPlus className="w-4 h-4" />
            <span>+ Offline Admission</span>
          </button>

          {/* EXCEL EXPORT BUTTON (Requested by user) */}
          <button
            onClick={handleExportExcel}
            className="px-4 py-2 bg-[#107C41] hover:bg-[#0b5c30] text-white rounded-xl text-xs font-black uppercase tracking-wider transition shadow flex items-center gap-2 transform hover:scale-[1.02]"
            title="Export all admission entries directly into Excel spreadsheet"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-200" />
            <span>Download Excel</span>
          </button>

        </div>

      </div>

      {/* 3. ADMISSION DATA TABLE */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 text-[11px] font-black uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Application Details</th>
                <th className="py-3 px-4">Applicant &amp; Parent</th>
                <th className="py-3 px-4">Course &amp; Class</th>
                <th className="py-3 px-4">Contact &amp; City</th>
                <th className="py-3 px-4">Academic &amp; Scholarship</th>
                <th className="py-3 px-4">Admission Source</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredAdmissions.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-400">
                    <FileSpreadsheet className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                    <p className="font-bold text-sm">No admission applications found.</p>
                    <p className="text-xs">Applications submitted via website admission form will appear here automatically.</p>
                  </td>
                </tr>
              ) : (
                filteredAdmissions.map((adm) => (
                  <tr key={adm.id} className="hover:bg-slate-50/80 transition">
                    
                    {/* App No & Date */}
                    <td className="py-3 px-4">
                      <span className="font-mono font-black text-brand-navy block text-xs">
                        {adm.applicationNo || 'RP-ADM-2026'}
                      </span>
                      <span className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                        <Calendar className="w-3 h-3" />
                        {(adm.createdAt || adm.date || '').slice(0, 10)}
                      </span>
                      {adm.studentId ? (
                        <span className="inline-flex items-center gap-1 mt-1 text-[10px] bg-emerald-100 text-emerald-900 border border-emerald-300 px-2 py-0.5 rounded-full font-mono font-black shadow-xs">
                          <Key className="w-2.5 h-2.5 text-emerald-700" />
                          {adm.studentId}
                        </span>
                      ) : adm.registrationNo ? (
                        <span className="inline-block mt-1 text-[9px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-mono font-bold">
                          Reg: {adm.registrationNo}
                        </span>
                      ) : null}
                    </td>

                    {/* Applicant & Parent */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-lg bg-slate-200 flex items-center justify-center overflow-hidden flex-shrink-0 border border-slate-300">
                          {adm.photoUrl ? (
                            <img src={adm.photoUrl} alt="Student" className="w-full h-full object-cover" />
                          ) : (
                            <User className="w-5 h-5 text-slate-400" />
                          )}
                        </div>
                        <div>
                          <div className="font-bold text-slate-900 leading-tight">
                            {adm.firstName} {adm.lastName}
                          </div>
                          <div className="text-[10px] text-slate-500 mt-0.5">
                            Father: {adm.fatherName || '—'}
                          </div>
                          <div className="text-[9px] text-slate-400">
                            {adm.gender} &bull; {adm.category} {adm.bloodGroup ? `&bull; ${adm.bloodGroup}` : ''}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Course & Class */}
                    <td className="py-3 px-4">
                      <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${
                        adm.stream === 'NEET'
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : adm.stream === 'IIT/JEE'
                          ? 'bg-amber-50 text-amber-800 border border-amber-200'
                          : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      }`}>
                        {adm.stream}
                      </span>
                      <span className="block text-[11px] font-semibold text-slate-700 mt-1">
                        {adm.targetClass}
                      </span>
                      <span className="block text-[10px] text-slate-400">
                        {adm.centre || 'Vijay Nagar'}
                      </span>
                    </td>

                    {/* Contact & City */}
                    <td className="py-3 px-4 text-xs">
                      <div className="flex items-center gap-1 font-mono font-bold text-brand-navy">
                        <Phone className="w-3 h-3 text-slate-400" />
                        <span>{adm.studentMobile || adm.parentMobile || '—'}</span>
                      </div>
                      {adm.parentMobile && adm.studentMobile && (
                        <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                          Parent: {adm.parentMobile}
                        </div>
                      )}
                      {adm.email && (
                        <div className="text-[10px] text-slate-600 flex items-center gap-1 mt-0.5 truncate max-w-[180px]" title={adm.email}>
                          <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                          <span className="truncate">{adm.email}</span>
                        </div>
                      )}
                      <div className="text-[10px] text-slate-500 flex items-center gap-1 mt-0.5">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        <span>{adm.city || 'Indore'}, {adm.state || 'MP'}</span>
                      </div>
                    </td>

                    {/* Academic & Scholarship */}
                    <td className="py-3 px-4 text-xs">
                      {adm.marksX && (
                        <div>
                          <span className="text-slate-500 text-[10px]">10th: </span>
                          <span className="font-bold text-slate-900">{adm.marksX}%</span>
                        </div>
                      )}
                      {adm.marksXII && (
                        <div>
                          <span className="text-slate-500 text-[10px]">12th: </span>
                          <span className="font-bold text-slate-900">{adm.marksXII}%</span>
                        </div>
                      )}
                      <div className="mt-1">
                        <span className="px-1.5 py-0.5 rounded bg-brand-yellow/20 text-brand-navy font-black text-[10px]">
                          Scholarship: {adm.scholarshipEligibility || '0%'}
                        </span>
                      </div>
                    </td>

                    {/* Admission Source Badge */}
                    <td className="py-3 px-4">
                      {(() => {
                        const effectiveSource = adm.admissionSource || adm.detectedExamSource || 'DIRECT';
                        const meta = getSourceMeta(effectiveSource);
                        return (
                          <div className="space-y-1">
                            <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-black ${meta.badgeClass}`}>
                              {meta.label}
                            </span>
                            {adm.detectedExamSource &&
                              adm.admissionSource &&
                              adm.detectedExamSource !== adm.admissionSource && (
                                <div className="text-[9px] text-slate-400 font-semibold">
                                  Detected: {getSourceMeta(adm.detectedExamSource).label}
                                </div>
                              )}
                          </div>
                        );
                      })()}
                    </td>

                    {/* Status Pill */}
                    <td className="py-3 px-4">
                      <select
                        value={adm.status || 'PENDING'}
                        onChange={(e) => handleQuickStatusChange(adm.id, e.target.value)}
                        className={`text-[10px] font-black uppercase tracking-wider px-2 py-1 rounded-lg border focus:outline-none cursor-pointer ${
                          adm.status === 'APPROVED' || adm.status === 'FEE_PAID'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                            : adm.status === 'VERIFIED'
                            ? 'bg-blue-50 text-blue-800 border-blue-300'
                            : adm.status === 'REJECTED'
                            ? 'bg-rose-50 text-rose-800 border-rose-300'
                            : 'bg-amber-50 text-amber-800 border-amber-300'
                        }`}
                      >
                        <option value="PENDING">PENDING</option>
                        <option value="VERIFIED">VERIFIED</option>
                        <option value="APPROVED">APPROVED</option>
                        <option value="FEE_PAID">FEE PAID</option>
                        <option value="REJECTED">REJECTED</option>
                      </select>
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleGenerateCredentials(adm)}
                          disabled={generatingCreds}
                          className={`p-1.5 rounded-lg transition flex items-center gap-1 font-bold text-[10px] ${
                            adm.studentId
                              ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200 border border-emerald-300'
                              : 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs'
                          }`}
                          title={adm.studentId ? `View ID: ${adm.studentId}` : 'Approve & Generate Student ID (Rankers@XXXXX)'}
                        >
                          <Key className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">{adm.studentId ? 'ID' : 'Enrol'}</span>
                        </button>

                        <button
                          onClick={() => handleCopyAdmission(adm)}
                          className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition"
                          title="Copy admission details"
                        >
                          {copiedRowId === adm.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>

                        <button
                          onClick={() => handleOpenDetailModal(adm)}
                          className="p-1.5 rounded-lg bg-brand-navy text-white hover:bg-[#081533] transition"
                          title="View &amp; Process Official Form"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => handleDelete(adm.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                          title="Delete Application"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>

                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. FULL FORM DETAILS & OFFICE PROCESSING MODAL */}
      {isModalOpen && selectedAdm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-3xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto border border-slate-200">
            
            {/* Modal Header */}
            <div className="p-6 bg-brand-navy text-white rounded-t-3xl flex items-center justify-between">
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-brand-yellow block">
                  Official Admission Form Record
                </span>
                <h3 className="text-xl font-black">
                  {selectedAdm.firstName} {selectedAdm.lastName} &bull; <span className="font-mono text-brand-yellow">{selectedAdm.applicationNo}</span>
                </h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition"
              >
                <X className="w-5 h-5 text-white" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              
              {/* Form Details Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                
                {/* Photo & Basic Info */}
                <div className="border border-slate-200 rounded-2xl p-4 text-center bg-slate-50">
                  <div className="w-32 h-40 mx-auto rounded-xl bg-slate-200 border-2 border-slate-300 overflow-hidden flex items-center justify-center mb-3">
                    {selectedAdm.photoUrl ? (
                      <img src={selectedAdm.photoUrl} alt="Student" className="w-full h-full object-cover" />
                    ) : (
                      <User className="w-12 h-12 text-slate-400" />
                    )}
                  </div>
                  <h4 className="font-black text-slate-900 text-sm">
                    {selectedAdm.firstName} {selectedAdm.lastName}
                  </h4>
                  <p className="text-xs text-slate-500 font-semibold mt-0.5">
                    Course: <strong className="text-brand-navy">{selectedAdm.stream}</strong> ({selectedAdm.targetClass})
                  </p>
                  <p className="text-xs text-slate-500">
                    Category: <strong>{selectedAdm.category}</strong> &bull; Blood: <strong>{selectedAdm.bloodGroup || 'N/A'}</strong>
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    DOB: <strong>{selectedAdm.dob || 'N/A'}</strong> &bull; Gender: <strong>{selectedAdm.gender}</strong>
                  </p>
                  {selectedAdm.aadharNo && (
                    <p className="text-[11px] font-mono text-slate-600 mt-1">
                      Aadhar: {selectedAdm.aadharNo}
                    </p>
                  )}
                </div>

                {/* Family & Correspondence Details */}
                <div className="border border-slate-200 rounded-2xl p-4 space-y-3 bg-white text-xs">
                  <h4 className="font-black text-brand-navy text-xs uppercase tracking-wider border-b pb-1.5">
                    Family &amp; Address
                  </h4>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Father / Guardian:</span>
                    <span className="font-bold text-slate-800">{selectedAdm.fatherName || '—'}</span>
                    {selectedAdm.fatherOccupation && <span className="text-slate-500"> ({selectedAdm.fatherOccupation})</span>}
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Mother:</span>
                    <span className="font-bold text-slate-800">{selectedAdm.motherName || '—'}</span>
                    {selectedAdm.motherOccupation && <span className="text-slate-500"> ({selectedAdm.motherOccupation})</span>}
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Address:</span>
                    <span className="font-semibold text-slate-700">{selectedAdm.address || '—'}</span>
                    <span className="block text-slate-500">{selectedAdm.city}, {selectedAdm.state} - {selectedAdm.pin}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Contacts:</span>
                    <span className="font-mono font-bold text-slate-800 block">Parent: {selectedAdm.parentMobile || '—'}</span>
                    <span className="font-mono font-bold text-slate-800 block">Student: {selectedAdm.studentMobile || '—'}</span>
                    <span className="text-slate-600 block">{selectedAdm.email || '—'}</span>
                  </div>
                </div>

                {/* Academic & Scholarship Details */}
                <div className="border border-slate-200 rounded-2xl p-4 space-y-3 bg-white text-xs">
                  <h4 className="font-black text-brand-navy text-xs uppercase tracking-wider border-b pb-1.5">
                    Academic Scores &amp; Scholarship
                  </h4>
                  <div>
                    <span className="text-slate-400 block text-[10px]">School / College:</span>
                    <span className="font-bold text-slate-800">{selectedAdm.schoolName || '—'}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-slate-400 block text-[10px]">10th Board:</span>
                      <span className="font-bold text-slate-800">{selectedAdm.marksX ? `${selectedAdm.marksX}%` : '—'}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">12th Board:</span>
                      <span className="font-bold text-slate-800">{selectedAdm.marksXII ? `${selectedAdm.marksXII}%` : '—'}</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-slate-400 block text-[10px]">Science Grade:</span>
                      <span className="font-bold text-slate-800">{selectedAdm.gradeScience || '—'}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">Maths Grade:</span>
                      <span className="font-bold text-slate-800">{selectedAdm.gradeMaths || '—'}</span>
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Exam Board:</span>
                    <span className="font-bold text-slate-800">{selectedAdm.examBoard || 'CBSE'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Scholarship Eligibility:</span>
                    <span className="px-2 py-0.5 rounded bg-brand-yellow font-black text-brand-navy text-xs inline-block">
                      {selectedAdm.scholarshipEligibility || '0%'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Heard About RankersPath:</span>
                    <span className="font-semibold text-slate-700">{selectedAdm.source || 'Website'}</span>
                  </div>
                </div>

              </div>

              {/* Office Administration Form */}
              <form onSubmit={handleSaveOfficeDetails} className="border-2 border-brand-navy/20 rounded-2xl p-5 bg-sky-50/40 space-y-4">
                <div className="flex items-center justify-between border-b border-sky-200 pb-2">
                  <h4 className="font-black text-brand-navy text-sm uppercase tracking-wider flex items-center gap-2">
                    <Building className="w-4 h-4 text-brand-navy" />
                    <span>For Office Use &bull; ERP Allotment &amp; Accounts</span>
                  </h4>
                  <span className="text-xs font-semibold text-slate-500">Edit and save office records</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                  
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Application Status</label>
                    <select
                      value={officeForm.status}
                      onChange={(e) => setOfficeForm(prev => ({ ...prev, status: e.target.value }))}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold text-brand-navy bg-white"
                    >
                      <option value="PENDING">PENDING</option>
                      <option value="VERIFIED">VERIFIED</option>
                      <option value="APPROVED">APPROVED</option>
                      <option value="FEE_PAID">FEE PAID</option>
                      <option value="REJECTED">REJECTED</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Admission Source</label>
                    <select
                      value={officeForm.admissionSource}
                      onChange={(e) => setOfficeForm(prev => ({ ...prev, admissionSource: e.target.value }))}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold text-brand-navy bg-white"
                    >
                      {ADMISSION_SOURCE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Student Email ID</label>
                    <input
                      type="email"
                      value={officeForm.email}
                      onChange={(e) => setOfficeForm(prev => ({ ...prev, email: e.target.value }))}
                      placeholder="student@example.com"
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Office Registration No.</label>
                    <input
                      type="text"
                      value={officeForm.registrationNo}
                      onChange={(e) => setOfficeForm(prev => ({ ...prev, registrationNo: e.target.value }))}
                      placeholder="e.g. REG-2026-0045"
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-mono font-bold"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Office Receipt No.</label>
                    <input
                      type="text"
                      value={officeForm.receiptNo}
                      onChange={(e) => setOfficeForm(prev => ({ ...prev, receiptNo: e.target.value }))}
                      placeholder="e.g. RCP-2026-0199"
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-mono font-bold"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Allotted Centre</label>
                    <select
                      value={officeForm.centre}
                      onChange={(e) => setOfficeForm(prev => ({ ...prev, centre: e.target.value }))}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-semibold"
                    >
                      <option value="Vijay Nagar Main Campus">Vijay Nagar Main Campus (HQ City Walk, Indore)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Assigned Counsellor</label>
                    <input
                      type="text"
                      value={officeForm.counsellorName}
                      onChange={(e) => setOfficeForm(prev => ({ ...prev, counsellorName: e.target.value }))}
                      placeholder="Counsellor Name"
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Promotions Executive</label>
                    <input
                      type="text"
                      value={officeForm.promotionsExecutive}
                      onChange={(e) => setOfficeForm(prev => ({ ...prev, promotionsExecutive: e.target.value }))}
                      placeholder="Executive Name"
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Fee Payment Mode</label>
                    <select
                      value={officeForm.feePaymentMode}
                      onChange={(e) => setOfficeForm(prev => ({ ...prev, feePaymentMode: e.target.value }))}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-semibold"
                    >
                      <option value="Lumpsum">Lumpsum (One-Time)</option>
                      <option value="Instalment">Instalment</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Amount Paid (₹)</label>
                    <input
                      type="text"
                      value={officeForm.amount}
                      onChange={(e) => setOfficeForm(prev => ({ ...prev, amount: e.target.value }))}
                      placeholder="e.g. 55000"
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-bold"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">1st Instalment Details</label>
                    <input
                      type="text"
                      value={officeForm.instalment1Paid}
                      onChange={(e) => setOfficeForm(prev => ({ ...prev, instalment1Paid: e.target.value }))}
                      placeholder="e.g. ₹55,000 (Paid 29/09)"
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">2nd Instalment Details</label>
                    <input
                      type="text"
                      value={officeForm.instalment2Paid}
                      onChange={(e) => setOfficeForm(prev => ({ ...prev, instalment2Paid: e.target.value }))}
                      placeholder="e.g. Due Dec 2026"
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block font-bold text-slate-700 mb-1">Demand Draft / Bank Details</label>
                    <input
                      type="text"
                      value={officeForm.drawnOn}
                      onChange={(e) => setOfficeForm(prev => ({ ...prev, drawnOn: e.target.value }))}
                      placeholder="DD No. / Bank Name / Transaction Ref"
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <label className="block font-bold text-slate-700 mb-1">Office Remarks / Verification Notes</label>
                    <input
                      type="text"
                      value={officeForm.officeRemarks}
                      onChange={(e) => setOfficeForm(prev => ({ ...prev, officeRemarks: e.target.value }))}
                      placeholder="Add administrative notes, document verification status, etc."
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                    />
                  </div>

                  {/* Student Portal Enrolment Credentials Box */}
                  <div className="sm:col-span-4 p-4 rounded-2xl bg-emerald-50/80 border border-emerald-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800 bg-emerald-200/60 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                        <Key className="w-3 h-3 text-emerald-700" />
                        <span>Enrolment &amp; Student Portal Access</span>
                      </span>
                      <h5 className="font-extrabold text-sm text-emerald-950 mt-1">
                        {selectedAdm.studentId ? (
                          <span>Enrolled Student ID: <strong className="font-mono text-brand-navy">{selectedAdm.studentId}</strong></span>
                        ) : (
                          <span>Assign Official Student ID (Rankers@XXXXX)</span>
                        )}
                      </h5>
                      <p className="text-xs text-emerald-700">
                        {selectedAdm.studentId
                          ? `Password: ${selectedAdm.studentPassword || 'Click View Credentials'} • Student can log in directly at website.`
                          : 'Generates unique random 5-digit Rankers@XXXXX ID and 8-digit numeric password for Enrolled Student Portal.'}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={generatingCreds}
                      onClick={() => handleGenerateCredentials(selectedAdm)}
                      className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-sm transition flex items-center gap-1.5 flex-shrink-0"
                    >
                      <Key className="w-3.5 h-3.5" />
                      <span>{selectedAdm.studentId ? 'View Credentials' : 'Enrol & Generate ID'}</span>
                    </button>
                  </div>

                </div>

                <div className="pt-2 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl text-xs font-bold transition flex items-center gap-1.5"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Print Form</span>
                  </button>

                  <button
                    type="submit"
                    disabled={savingOffice}
                    className="px-5 py-2 bg-brand-navy hover:bg-[#081533] text-white rounded-xl text-xs font-black uppercase tracking-wider transition shadow flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {savingOffice ? (
                      <span>Saving...</span>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-brand-yellow" />
                        <span>Save Office Record</span>
                      </>
                    )}
                  </button>
                </div>

              </form>

            </div>

          </div>
        </div>
      )}

      {/* 5. STUDENT CREDENTIALS POPUP MODAL (Rankers@XXXX) */}
      {credentialModalOpen && generatedCreds && (
        <div className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 relative">
            <button
              onClick={() => setCredentialModalOpen(false)}
              className="absolute top-4 right-4 p-2 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto mb-3 shadow-inner">
              <Key className="w-6 h-6" />
            </div>

            <div className="text-center mb-5">
              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                Official Admission Enrolment
              </span>
              <h3 className="text-lg font-black text-slate-900 mt-1">
                Student Portal Credentials
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Generated for <strong>{generatedCreds.studentName}</strong> ({generatedCreds.applicationNo})
              </p>
            </div>

            <div className="space-y-3 bg-slate-50 rounded-2xl p-4 border border-slate-200 mb-5 text-xs">
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400 block mb-0.5">
                  Official Student ID (User Login)
                </span>
                <div className="flex items-center justify-between p-2.5 bg-white rounded-xl border border-slate-200 font-mono font-black text-brand-navy text-sm">
                  <span>{generatedCreds.studentId}</span>
                  <button
                    type="button"
                    onClick={() => handleCopyText(generatedCreds.studentId, 'id')}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-brand-navy hover:bg-slate-50 transition"
                    title="Copy Student ID"
                  >
                    {copiedField === 'id' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-0.5">
                  <span className="text-[10px] font-bold uppercase text-slate-400">
                    Random Portal Password
                  </span>
                  <button
                    type="button"
                    disabled={generatingCreds}
                    onClick={() => handleGenerateCredentials({ id: generatedCreds.admissionId, firstName: generatedCreds.studentName, lastName: '', studentId: generatedCreds.studentId, email: credEmail }, true)}
                    className="text-[10px] font-black text-sky-700 hover:underline disabled:opacity-50"
                  >
                    {generatingCreds ? 'Generating...' : 'Regenerate Random Password'}
                  </button>
                </div>
                <div className="flex items-center justify-between p-2.5 bg-white rounded-xl border border-slate-200 font-mono font-black text-slate-800 text-sm">
                  <span className="truncate">{generatedCreds.password}</span>
                  <button
                    type="button"
                    onClick={() => handleCopyText(generatedCreds.password, 'pass')}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-brand-navy hover:bg-slate-50 transition shrink-0"
                    title="Copy Password"
                  >
                    {copiedField === 'pass' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="pt-1 text-[11px] text-slate-500">
                <span>Portal Link: </span>
                <span className="font-mono font-bold text-slate-700">{PUBLIC_PORTAL_URL}/</span>
              </div>
            </div>

            {/* Email Delivery Block */}
            <div className="mb-4 p-3.5 rounded-2xl bg-sky-50/70 border border-sky-200 space-y-2 text-xs">
              <label className="block text-[10px] font-black uppercase tracking-wider text-brand-navy">
                Send Approval &amp; Login Details to Student Email
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="email"
                  value={credEmail}
                  onChange={(e) => setCredEmail(e.target.value)}
                  placeholder="student@example.com"
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-brand-navy"
                />
                <button
                  type="button"
                  disabled={credSendingEmail}
                  onClick={handleSendCredentialsToEmail}
                  className="px-3.5 py-2 rounded-xl bg-brand-navy hover:bg-[#081533] text-white font-bold text-xs flex items-center gap-1.5 shrink-0 disabled:opacity-60"
                >
                  <Mail className="w-3.5 h-3.5 text-brand-yellow" />
                  <span>{credSendingEmail ? 'Sending...' : 'Send Email'}</span>
                </button>
              </div>
              {credEmailFeedback && (
                <p className={`text-[11px] font-bold ${credEmailFeedback.sent ? 'text-emerald-700' : 'text-amber-700'}`}>
                  {credEmailFeedback.message}
                </p>
              )}
              {credEmail && credEmail.includes('@') && (
                <a
                  href={`mailto:${encodeURIComponent(credEmail.trim())}?subject=${encodeURIComponent(
                    `RankersPath Admission Approved — Student ID ${generatedCreds.studentId}`
                  )}&body=${encodeURIComponent(
                    `Dear ${generatedCreds.studentName},\n\nCongratulations! Your admission at RankersPath (${generatedCreds.stream || ''} ${generatedCreds.targetClass || ''}) has been approved.\n\nYour Student Portal Login Credentials:\nPortal Link: ${PUBLIC_PORTAL_URL}/\nRegistered Email: ${credEmail.trim()}\nStudent ID: ${generatedCreds.studentId}\nTemporary Password: ${generatedCreds.password}\n\nYou can log in with your Email or Student ID and change your password inside the portal (or use Forgot Password with Email OTP anytime).\n\nTeam RankersPath Indore`
                  )}`}
                  className="inline-flex items-center gap-1.5 text-[11px] font-bold text-sky-700 hover:underline"
                >
                  <Send className="w-3 h-3" />
                  <span>Or open pre-filled email in Email App</span>
                </a>
              )}
            </div>

            <div className="space-y-2">
              {/* WhatsApp Share Button */}
              {generatedCreds.mobile && (
                <a
                  href={`https://wa.me/91${generatedCreds.mobile.replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(
                    `Dear ${generatedCreds.studentName},\nCongratulations! Your admission at RankersPath is confirmed.\n\nYour Student Portal Credentials are:\nStudent ID: ${generatedCreds.studentId}\nPassword: ${generatedCreds.password}\nLogin at: ${PUBLIC_PORTAL_URL}/\n\nTeam RankersPath Indore`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 bg-[#25D366] hover:bg-[#1ebd5a] text-white rounded-xl text-xs font-black uppercase tracking-wider transition shadow flex items-center justify-center gap-2"
                >
                  <Share2 className="w-4 h-4" />
                  <span>Send Credentials on WhatsApp</span>
                </a>
              )}

              <button
                type="button"
                onClick={() => {
                  const fullMsg = `Dear ${generatedCreds.studentName}, your RankersPath Student Portal ID is ${generatedCreds.studentId} and Password is ${generatedCreds.password}. Login at ${PUBLIC_PORTAL_URL}/`;
                  handleCopyText(fullMsg, 'all');
                }}
                className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2"
              >
                {copiedField === 'all' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                <span>{copiedField === 'all' ? 'Copied Full Message!' : 'Copy Full Message Text'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. OFFLINE / WALK-IN IN-PERSON ADMISSION MODAL */}
      {offlineModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-3xl w-full shadow-2xl border border-slate-200 overflow-hidden my-6 flex flex-col max-h-[92vh]">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-brand-navy to-[#132963] px-5 sm:px-6 py-4 text-white flex items-center justify-between border-b border-brand-yellow/30 flex-shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-brand-yellow text-brand-navy flex items-center justify-center font-black">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-brand-yellow block">
                    Vijay Nagar Centre &bull; Admin Desk Intake
                  </span>
                  <h3 className="text-base sm:text-lg font-black text-white">
                    Offline / In-Person Student Admission
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOfflineModalOpen(false)}
                className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
                aria-label="Close offline admission modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form Body */}
            <form onSubmit={handleCreateOfflineAdmission} className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-5 text-xs">
              {offlineError && (
                <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{offlineError}</span>
                </div>
              )}

              {/* Basic Identity & Course */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">First Name *</label>
                  <input
                    type="text"
                    required
                    value={offlineForm.firstName}
                    onChange={(e) => setOfflineForm({ ...offlineForm, firstName: e.target.value })}
                    placeholder="e.g. Aarav"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-brand-navy focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Last Name</label>
                  <input
                    type="text"
                    value={offlineForm.lastName}
                    onChange={(e) => setOfflineForm({ ...offlineForm, lastName: e.target.value })}
                    placeholder="e.g. Sharma"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-brand-navy focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Father&apos;s Name</label>
                  <input
                    type="text"
                    value={offlineForm.fatherName}
                    onChange={(e) => setOfflineForm({ ...offlineForm, fatherName: e.target.value })}
                    placeholder="Father / Guardian name"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-brand-navy focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Student Mobile *</label>
                  <input
                    type="tel"
                    required
                    maxLength={10}
                    value={offlineForm.studentMobile}
                    onChange={(e) => setOfflineForm({ ...offlineForm, studentMobile: e.target.value.replace(/\D/g, '') })}
                    placeholder="10-digit mobile"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono focus:ring-2 focus:ring-brand-navy focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Parent Mobile</label>
                  <input
                    type="tel"
                    maxLength={10}
                    value={offlineForm.parentMobile}
                    onChange={(e) => setOfflineForm({ ...offlineForm, parentMobile: e.target.value.replace(/\D/g, '') })}
                    placeholder="Guardian mobile"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono focus:ring-2 focus:ring-brand-navy focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Student Email * (For Login)</label>
                  <input
                    type="email"
                    required
                    value={offlineForm.email}
                    onChange={(e) => setOfflineForm({ ...offlineForm, email: e.target.value })}
                    placeholder="student@example.com"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-brand-navy focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Course Stream *</label>
                  <select
                    value={offlineForm.stream}
                    onChange={(e) => {
                      const nextStream = e.target.value;
                      setOfflineForm({
                        ...offlineForm,
                        stream: nextStream,
                        targetClass: normalizeClassForBatch(nextStream, offlineForm.targetClass)
                      });
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white"
                  >
                    <option value="NEET">NEET (Class 11th / 12th)</option>
                    <option value="IIT/JEE">IIT-JEE (Class 11th / 12th)</option>
                    <option value="FOUNDATION">Foundation (Class 9th &amp; 10th)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Target Class *</label>
                  <select
                    value={offlineForm.targetClass}
                    onChange={(e) => setOfflineForm({ ...offlineForm, targetClass: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white"
                  >
                    {getClassesForBatch(offlineForm.stream).map((cls) => (
                      <option key={cls.value} value={cls.value}>{cls.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Source Attribution</label>
                  <select
                    value={offlineForm.admissionSource}
                    onChange={(e) => setOfflineForm({ ...offlineForm, admissionSource: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white"
                  >
                    <option value="AUTO">Auto-Detect (Check RSAT / RANKEX)</option>
                    {ADMISSION_SOURCE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">School Name</label>
                  <input
                    type="text"
                    value={offlineForm.schoolName}
                    onChange={(e) => setOfflineForm({ ...offlineForm, schoolName: e.target.value })}
                    placeholder="School name"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-brand-navy focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">City</label>
                  <input
                    type="text"
                    value={offlineForm.city}
                    onChange={(e) => setOfflineForm({ ...offlineForm, city: e.target.value })}
                    placeholder="Indore"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-brand-navy focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Scholarship %</label>
                  <input
                    type="text"
                    value={offlineForm.scholarshipEligibility}
                    onChange={(e) => setOfflineForm({ ...offlineForm, scholarshipEligibility: e.target.value })}
                    placeholder="e.g. 50% or 0%"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-brand-navy focus:outline-none"
                  />
                </div>
              </div>

              {/* Office Payment & Centre Block */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Centre</label>
                  <input
                    type="text"
                    value={offlineForm.centre}
                    onChange={(e) => setOfflineForm({ ...offlineForm, centre: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Receipt No</label>
                  <input
                    type="text"
                    value={offlineForm.receiptNo}
                    onChange={(e) => setOfflineForm({ ...offlineForm, receiptNo: e.target.value })}
                    placeholder="e.g. RP-OFF-101"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Fee Mode</label>
                  <select
                    value={offlineForm.feePaymentMode}
                    onChange={(e) => setOfflineForm({ ...offlineForm, feePaymentMode: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold"
                  >
                    <option value="Instalment">Instalment</option>
                    <option value="One-Time / Lump Sum">One-Time / Lump Sum</option>
                    <option value="Cash">Cash at Centre</option>
                    <option value="UPI / Card POS">UPI / Card POS</option>
                    <option value="DD / Cheque">DD / Cheque</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Amount Paid (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={offlineForm.amount}
                    onChange={(e) => setOfflineForm({ ...offlineForm, amount: e.target.value })}
                    placeholder="e.g. 25000"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono"
                  />
                </div>
              </div>

              {/* Instant Enrol Toggle */}
              <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={offlineForm.approveImmediately}
                  onChange={(e) => setOfflineForm({ ...offlineForm, approveImmediately: e.target.checked })}
                  className="mt-0.5 w-4 h-4 text-emerald-600 rounded"
                />
                <div>
                  <span className="font-black text-emerald-950 block">
                    Approve Immediately &amp; Generate Student Login (Rankers@XXXXX + 8-Digit Random Password)
                  </span>
                  <span className="text-[11px] text-emerald-800">
                    Walk-in admission save hote hi student portal account active ho jayega aur credentials screen + email par mil jayenge.
                  </span>
                </div>
              </label>

              {/* Footer Buttons */}
              <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setOfflineModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingOffline}
                  className="px-6 py-2.5 rounded-xl bg-brand-navy hover:bg-slate-800 text-brand-yellow font-black uppercase tracking-wider shadow-md transition disabled:opacity-50 flex items-center gap-2 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>{creatingOffline ? 'Enrolling Student...' : 'Save Offline Admission'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
