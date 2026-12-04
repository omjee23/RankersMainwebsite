const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { collections } = require('../config/db');
const { jsonToCsv } = require('../utils/excelParser');
const {
  computeAdmissionAttribution,
  syncEnrollmentAcrossExamRecords,
  normalizeSource
} = require('../utils/enrollmentAttribution');
const { sendStudentAdmissionCredentialsEmail } = require('../services/emailService');

function generateRandomStudentPassword(length = 8) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  let suffix = '';
  for (let i = 0; i < Math.max(5, length - 3); i++) {
    suffix += chars[crypto.randomInt(0, chars.length)];
  }
  return `Rp@${suffix}`;
}

function getNextStudentId() {
  let maxSeq = 1000;
  const allAdmissions = collections.admissions.find();
  const allUsers = collections.users.find();
  const checkItem = (item) => {
    if (!item) return;
    const sId = item.studentId || item.rollNumber;
    if (sId) {
      const match = String(sId).match(/Rankers@(\d+)/i);
      if (match && match[1]) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num) && num > maxSeq) maxSeq = num;
      }
    }
  };
  allAdmissions.forEach(checkItem);
  allUsers.forEach(checkItem);
  return `Rankers@${maxSeq + 1}`;
}

async function provisionApprovedStudentCredentials(admission, options = {}) {
  const id = admission.id;
  const studentId = (options.studentId || admission.studentId || '').trim() || getNextStudentId();
  const shouldGenerateNewPass = Boolean(
    options.regeneratePassword || !admission.studentId || !admission.studentPassword
  );
  const plainPassword = options.password
    ? String(options.password).trim()
    : shouldGenerateNewPass
      ? generateRandomStudentPassword()
      : admission.studentPassword;

  const studentName = `${admission.firstName || ''} ${admission.lastName || ''}`.trim() || 'Admitted Student';
  const studentMobile = admission.studentMobile || admission.parentMobile || '';
  const targetEmail = String(
    options.email !== undefined ? options.email : (admission.email || '')
  )
    .trim()
    .toLowerCase();

  const rsatList = collections.rsatRegistrations.find();
  const rankxList = collections.rankXRegistrations.find();
  const attr = computeAdmissionAttribution(admission, { rsatList, rankxList });
  const finalAdmissionSource = options.admissionSource
    ? normalizeSource(options.admissionSource, attr.admissionSource)
    : attr.admissionSource;

  const updatedAdm = collections.admissions.findByIdAndUpdate(id, {
    status: 'APPROVED',
    isEnrolled: true,
    studentId,
    studentPassword: plainPassword,
    ...(targetEmail ? { email: targetEmail } : {}),
    admissionSource: finalAdmissionSource,
    enrolledAt: admission.enrolledAt || new Date().toISOString()
  });

  syncEnrollmentAcrossExamRecords({
    studentMobile: admission.studentMobile,
    parentMobile: admission.parentMobile,
    email: targetEmail || admission.email,
    studentId,
    admissionNo: admission.applicationNo,
    admissionId: admission.id,
    batchName: `${admission.stream || 'NEET'} Achiever Batch 2026-27`,
    centre: admission.centre || 'Vijay Nagar Main Campus',
    admissionSource: finalAdmissionSource,
    isEnrolled: true
  });

  const STAFF_ROLES = new Set(['admin', 'superadmin', 'faculty', 'teacher', 'staff']);
  const studentUsers = collections.users
    .find()
    .filter((u) => !STAFF_ROLES.has(String(u.role || 'student').trim().toLowerCase()));

  let user = studentUsers.find((u) => u.studentId && u.studentId.toLowerCase() === studentId.toLowerCase());
  if (!user && targetEmail) {
    user = studentUsers.find((u) => u.email && u.email.trim().toLowerCase() === targetEmail);
  }
  if (!user && studentMobile) {
    const cleanMob = String(studentMobile).replace(/\D/g, '').slice(-10);
    user = studentUsers.find(
      (u) => u.mobile && String(u.mobile).replace(/\D/g, '').slice(-10) === cleanMob
    );
  }

  const userEmail = targetEmail || String(user?.email || '').trim().toLowerCase();
  const hashedPassword = await bcrypt.hash(plainPassword, 10);

  if (user) {
    user = collections.users.findByIdAndUpdate(user.id, {
      fullName: studentName,
      mobile: studentMobile,
      email: userEmail,
      role: 'student',
      isEnrolled: true,
      studentId,
      password: hashedPassword,
      targetClass: admission.targetClass || user.targetClass,
      targetStream: admission.stream || user.targetStream,
      centreName: admission.centre || user.centreName || 'Vijay Nagar Main Campus',
      admissionNo: admission.applicationNo,
      batchName: `${admission.stream || 'NEET'} Achiever Batch 2026-27`
    });
  } else {
    user = collections.users.create({
      fullName: studentName,
      mobile: studentMobile,
      email: userEmail,
      role: 'student',
      isEnrolled: true,
      studentId,
      password: hashedPassword,
      targetClass: admission.targetClass || 'Class 11',
      targetStream: admission.stream || 'NEET',
      centreName: admission.centre || 'Vijay Nagar Main Campus',
      admissionNo: admission.applicationNo,
      batchName: `${admission.stream || 'NEET'} Achiever Batch 2026-27`,
      verifiedAt: new Date().toISOString()
    });
  }

  let emailResult = {
    emailSent: false,
    message: 'No student email address saved on admission form.'
  };
  if (options.sendEmail !== false && userEmail && userEmail.includes('@')) {
    emailResult = await sendStudentAdmissionCredentialsEmail({
      toEmail: userEmail,
      studentName,
      applicationNo: admission.applicationNo,
      studentId,
      password: plainPassword,
      stream: admission.stream,
      targetClass: admission.targetClass,
      centre: admission.centre || 'Vijay Nagar Main Campus, Indore',
      portalUrl: options.portalUrl || process.env.MAIN_WEBSITE_URL || 'https://rankerspath.co.in/'
    });
  }

  return {
    updatedAdm,
    credentials: {
      admissionId: admission.id,
      applicationNo: admission.applicationNo,
      studentId,
      password: plainPassword,
      studentName,
      mobile: studentMobile,
      email: userEmail,
      emailSent: Boolean(emailResult.emailSent),
      emailStatusMessage: emailResult.message,
      stream: admission.stream,
      targetClass: admission.targetClass,
      centre: admission.centre
    }
  };
}

/**
 * Generate next formatted Application Number: RP-ADM-2026-XXXX
 */
function generateApplicationNumber() {
  const all = collections.admissions.find();
  const nextSeq = all.length + 101;
  const padded = String(nextSeq).padStart(4, '0');
  return `RP-ADM-2026-${padded}`;
}

/**
 * Public: Submit Admission Application Form
 */
async function submitAdmission(req, res, next) {
  try {
    const payload = req.body;
    let firstName = payload.firstName;
    let lastName = payload.lastName;

    if (!firstName && (payload.studentName || payload.fullName)) {
      const parts = (payload.studentName || payload.fullName).trim().split(/\s+/);
      firstName = parts[0];
      lastName = parts.slice(1).join(' ') || lastName || '';
    }

    const effectiveMobile = payload.studentMobile || payload.parentMobile || payload.mobile;
    const cleanEmail = String(payload.email || '').trim().toLowerCase();

    if (!firstName || !effectiveMobile) {
      return res.status(400).json({
        success: false,
        message: 'First Name (or Full Name) and at least one Mobile number are mandatory.'
      });
    }

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: 'A valid Student Email ID is compulsory for approval and login details.'
      });
    }

    const applicationNo = generateApplicationNumber();
    const today = new Date().toISOString().split('T')[0];

    const admissionRecord = {
      applicationNo,
      registrationNo: payload.registrationNo || '',
      receiptNo: payload.receiptNo || '',
      date: payload.date || today,
      photoUrl: payload.photoUrl || '',
      documents: payload.documents || {},
      stream: payload.stream || 'NEET',
      targetClass: payload.targetClass || 'XI studying',
      
      // Personal Details
      firstName: (firstName || '').trim(),
      lastName: (lastName || '').trim(),
      studentName: `${(firstName || '').trim()} ${(lastName || '').trim()}`.trim(),
      fatherName: (payload.fatherName || '').trim(),
      motherName: (payload.motherName || '').trim(),
      fatherOccupation: (payload.fatherOccupation || '').trim(),
      motherOccupation: (payload.motherOccupation || '').trim(),
      dob: payload.dob || '',
      gender: payload.gender || 'Male',
      bloodGroup: payload.bloodGroup || '',
      category: payload.category || 'GEN',
      nationality: payload.nationality || 'Indian',
      aadharNo: (payload.aadharNo || '').replace(/\s+/g, ''),

      // Correspondence Address
      address: (payload.address || '').trim(),
      city: (payload.city || 'Indore').trim(),
      state: (payload.state || 'Madhya Pradesh').trim(),
      pin: (payload.pin || '').trim(),
      phoneResidence: payload.phoneResidence || '',
      phoneOffice: payload.phoneOffice || '',
      parentMobile: (payload.parentMobile || '').trim(),
      studentMobile: (payload.studentMobile || effectiveMobile || '').trim(),
      smsMobile: (payload.smsMobile || payload.studentMobile || effectiveMobile || '').trim(),
      email: (payload.email || '').trim().toLowerCase(),
      facebookId: payload.facebookId || '',
      twitterId: payload.twitterId || '',

      // Education Details
      studentClassCategory: payload.studentClassCategory || 'X passed / XI studying',
      schoolName: (payload.schoolName || '').trim(),
      marksX: payload.marksX || '',
      marksXII: payload.marksXII || '',
      gradeScience: payload.gradeScience || '',
      gradeMaths: payload.gradeMaths || '',
      examBoard: payload.examBoard || 'CBSE',
      scholarshipEligibility: payload.scholarshipEligibility || '0%',

      // Information Source
      source: payload.source || 'Website',

      // Sign-off & Consent
      place: (payload.place || 'Indore').trim(),
      studentSignatureName: payload.studentSignatureName || `${payload.firstName} ${payload.lastName}`.trim(),
      parentSignatureName: payload.parentSignatureName || payload.fatherName || 'Parent / Guardian',
      declarationAccepted: Boolean(payload.declarationAccepted),

      // Office Administration Fields
      status: 'PENDING', // PENDING, VERIFIED, APPROVED, FEE_PAID, REJECTED
      demandDraftNo: '',
      amount: '',
      drawnOn: '',
      centre: payload.centre || 'Vijay Nagar Main Campus',
      counsellorName: 'Admissions Desk',
      promotionsExecutive: '',
      feePaymentMode: 'Instalment',
      instalment1Paid: '',
      instalment2Paid: '',
      instalment3Paid: '',
      officeRemarks: 'Application submitted via Website Admission Portal.'
    };

    const rsatList = collections.rsatRegistrations.find();
    const rankxList = collections.rankXRegistrations.find();
    const attr = computeAdmissionAttribution(admissionRecord, { rsatList, rankxList });
    admissionRecord.admissionSource = payload.admissionSource
      ? normalizeSource(payload.admissionSource, attr.detectedSource)
      : attr.detectedSource;

    const savedDoc = collections.admissions.create(admissionRecord);

    return res.status(201).json({
      success: true,
      message: 'Admission form successfully submitted! Our counsellor will connect with you.',
      data: savedDoc
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Admin: Get all admission applications with filtering & search
 */
async function getAllAdmissions(req, res, next) {
  try {
    const { stream, status, search, source } = req.query;
    const rsatList = collections.rsatRegistrations.find();
    const rankxList = collections.rankXRegistrations.find();

    let list = collections.admissions.find().map((item) => {
      const attr = computeAdmissionAttribution(item, { rsatList, rankxList });
      return {
        ...item,
        hasRsat: attr.hasRsat,
        hasRankx: attr.hasRankx,
        detectedSource: attr.detectedSource,
        admissionSource: attr.admissionSource
      };
    });

    if (stream && stream !== 'ALL') {
      list = list.filter(item => item.stream === stream);
    }

    if (status && status !== 'ALL') {
      list = list.filter(item => item.status === status);
    }

    if (source && source !== 'ALL') {
      const normFilter = normalizeSource(source, source);
      list = list.filter(item => item.admissionSource === normFilter);
    }

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(item => {
        const full = `${item.firstName || ''} ${item.lastName || ''} ${item.applicationNo || ''} ${item.studentMobile || ''} ${item.parentMobile || ''} ${item.city || ''} ${item.registrationNo || ''}`.toLowerCase();
        return full.includes(q);
      });
    }

    // Sort descending by creation date
    list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    return res.json({
      success: true,
      count: list.length,
      data: list
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Admin: Get single admission by ID
 */
async function getAdmissionById(req, res, next) {
  try {
    const { id } = req.params;
    const doc = collections.admissions.findById(id);
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Admission application not found' });
    }
    return res.json({ success: true, data: doc });
  } catch (err) {
    next(err);
  }
}

/**
 * Admin: Update admission status & office administration details
 */
async function updateAdmission(req, res, next) {
  try {
    const { id } = req.params;
    const updates = { ...req.body };

    const existing = collections.admissions.findById(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Admission application not found' });
    }

    if (updates.admissionSource !== undefined) {
      updates.admissionSource = normalizeSource(updates.admissionSource, 'DIRECT');
    }
    if (updates.email !== undefined) {
      updates.email = String(updates.email || '').trim().toLowerCase();
    }

    const updated = collections.admissions.findByIdAndUpdate(id, updates);

    // Sync updated email onto linked student user account if present so Student Login & Forgot Password OTP match
    if (updates.email !== undefined && updated.email) {
      const STAFF_ROLES = new Set(['admin', 'superadmin', 'faculty', 'teacher', 'staff']);
      const allUsers = collections.users.find().filter(
        (u) => !STAFF_ROLES.has(String(u.role || 'student').trim().toLowerCase())
      );
      let linkedUser = updated.studentId
        ? allUsers.find((u) => u.studentId && u.studentId.toLowerCase() === updated.studentId.toLowerCase())
        : null;
      if (!linkedUser && (updated.studentMobile || updated.parentMobile)) {
        const mob = String(updated.studentMobile || updated.parentMobile).replace(/\D/g, '').slice(-10);
        linkedUser = allUsers.find((u) => u.mobile && String(u.mobile).replace(/\D/g, '').slice(-10) === mob);
      }
      if (linkedUser) {
        collections.users.findByIdAndUpdate(linkedUser.id, { email: updated.email });
      }
    }

    const isApprovedStatus = String(updated.status || '').toUpperCase() === 'APPROVED';
    let finalDoc = updated;
    let generatedCredentials = null;

    if (isApprovedStatus && (!updated.studentId || !updated.studentPassword)) {
      const provisioned = await provisionApprovedStudentCredentials(updated, {
        email: updated.email,
        admissionSource: updated.admissionSource,
        portalUrl: req.body.portalUrl
      });
      finalDoc = provisioned.updatedAdm;
      generatedCredentials = provisioned.credentials;
    }

    const isNowEnrolled = Boolean(
      finalDoc.isEnrolled ||
        ['APPROVED', 'FEE_PAID', 'ENROLLED'].includes(String(finalDoc.status || '').toUpperCase())
    );

    if (isNowEnrolled || updates.admissionSource !== undefined) {
      syncEnrollmentAcrossExamRecords({
        studentMobile: finalDoc.studentMobile,
        parentMobile: finalDoc.parentMobile,
        email: finalDoc.email,
        studentId: finalDoc.studentId,
        admissionNo: finalDoc.applicationNo,
        admissionId: finalDoc.id,
        batchName: finalDoc.batchName || `${finalDoc.stream || 'NEET'} Achiever Batch 2026-27`,
        centre: finalDoc.centre,
        admissionSource: finalDoc.admissionSource,
        isEnrolled: isNowEnrolled
      });
    }

    const rsatList = collections.rsatRegistrations.find();
    const rankxList = collections.rankXRegistrations.find();
    const attr = computeAdmissionAttribution(finalDoc, { rsatList, rankxList });

    return res.json({
      success: true,
      message: generatedCredentials
        ? `Admission approved! Login credentials created for ${generatedCredentials.email || generatedCredentials.studentId}.`
        : 'Admission details updated successfully',
      data: {
        ...finalDoc,
        hasRsat: attr.hasRsat,
        hasRankx: attr.hasRankx,
        detectedSource: attr.detectedSource,
        admissionSource: attr.admissionSource
      },
      generatedCredentials
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Admin: Delete admission application
 */
async function deleteAdmission(req, res, next) {
  try {
    const { id } = req.params;
    const success = collections.admissions.deleteById(id);
    if (!success) {
      return res.status(404).json({ success: false, message: 'Admission application not found' });
    }
    return res.json({ success: true, message: 'Admission record deleted successfully' });
  } catch (err) {
    next(err);
  }
}

/**
 * Admin: Export All Admissions to Excel (CSV with UTF-8 BOM)
 */
async function exportAdmissionsCsv(req, res, next) {
  try {
    const { stream, status } = req.query;
    let list = collections.admissions.find();

    if (stream && stream !== 'ALL') {
      list = list.filter(item => item.stream === stream);
    }
    if (status && status !== 'ALL') {
      list = list.filter(item => item.status === status);
    }

    list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    // Flatten / map records to friendly Excel columns
    const exportRows = list.map(item => ({
      'Application No': item.applicationNo || '',
      'Date of Submission': (item.createdAt || '').slice(0, 10),
      'Status': item.status || 'PENDING',
      'Target Stream': item.stream || '',
      'Target Class': item.targetClass || '',
      'Student Name': `${item.firstName || ''} ${item.lastName || ''}`.trim(),
      'Gender': item.gender || '',
      'Date of Birth': item.dob || '',
      'Category': item.category || '',
      'Blood Group': item.bloodGroup || '',
      'Aadhar No': item.aadharNo || '',
      'Father Name': item.fatherName || '',
      'Mother Name': item.motherName || '',
      'Father Occupation': item.fatherOccupation || '',
      'Mother Occupation': item.motherOccupation || '',
      'Student Mobile': item.studentMobile || '',
      'Parent Mobile': item.parentMobile || '',
      'Email ID': item.email || '',
      'Address': item.address || '',
      'City': item.city || '',
      'State': item.state || '',
      'PIN Code': item.pin || '',
      'School / College': item.schoolName || '',
      '10th Board Marks (%)': item.marksX || '',
      '12th Board Marks (%)': item.marksXII || '',
      '10th Grade Science': item.gradeScience || '',
      '10th Grade Maths': item.gradeMaths || '',
      'Board of Exam': item.examBoard || '',
      'Scholarship Eligibility': item.scholarshipEligibility || '',
      'Admission Source': item.admissionSource || 'DIRECT',
      'How they knew RP': item.source || '',
      'Office Reg No': item.registrationNo || '',
      'Office Receipt No': item.receiptNo || '',
      'Centre': item.centre || '',
      'Fee Mode': item.feePaymentMode || '',
      'Instalment 1': item.instalment1Paid || '',
      'Instalment 2': item.instalment2Paid || '',
      'Counsellor': item.counsellorName || '',
      'Promotions Exec': item.promotionsExecutive || '',
      'Office Remarks': item.officeRemarks || ''
    }));

    const csvBody = jsonToCsv(exportRows);
    // Add UTF-8 BOM (\uFEFF) so Excel on Windows/Mac opens without mojibake/encoding issues
    const csvWithBom = '\uFEFF' + csvBody;

    const filename = `RankersPath_Admissions_${Date.now()}.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.status(200).send(csvWithBom);
  } catch (err) {
    next(err);
  }
}

/**
 * Admin: Generate Student ID (Rankers@XXXX) and Password & Enrol Student
 * Endpoint: POST /api/admissions/:id/generate-credentials
 */
async function generateStudentCredentials(req, res, next) {
  try {
    const { id } = req.params;
    const admission = collections.admissions.findById(id);

    if (!admission) {
      return res.status(404).json({ success: false, message: 'Admission application not found' });
    }

    const { credentials } = await provisionApprovedStudentCredentials(admission, req.body || {});

    return res.json({
      success: true,
      message: `Student credentials generated successfully! Student ID: ${credentials.studentId}`,
      data: credentials
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Admin: Send / Resend Student Credentials to Email
 * Endpoint: POST /api/admissions/:id/send-credentials-email
 */
async function sendAdmissionCredentialsEmailHandler(req, res, next) {
  try {
    const { id } = req.params;
    const admission = collections.admissions.findById(id);
    if (!admission) {
      return res.status(404).json({ success: false, message: 'Admission application not found' });
    }

    const targetEmail = String(req.body.email !== undefined ? req.body.email : (admission.email || '')).trim().toLowerCase();
    if (!targetEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid student email address.'
      });
    }

    // If credentials weren't generated yet or studentPassword was cleared, provision random password + ID automatically
    if (!admission.studentId || !admission.studentPassword) {
      const { credentials } = await provisionApprovedStudentCredentials(admission, {
        email: targetEmail,
        regeneratePassword: !admission.studentPassword,
        portalUrl: req.body.portalUrl
      });
      return res.json({
        success: true,
        message: credentials.emailStatusMessage,
        data: credentials
      });
    }

    // Persist email if updated by admin
    if (targetEmail !== (admission.email || '').trim().toLowerCase()) {
      collections.admissions.findByIdAndUpdate(id, { email: targetEmail });
    }
    const STAFF_ROLES = new Set(['admin', 'superadmin', 'faculty', 'teacher', 'staff']);
    const linkedUser = collections.users
      .find()
      .find(
        (u) =>
          !STAFF_ROLES.has(String(u.role || 'student').trim().toLowerCase()) &&
          ((u.studentId && u.studentId === admission.studentId) ||
            (admission.studentMobile && u.mobile === admission.studentMobile))
      );
    if (linkedUser) {
      collections.users.findByIdAndUpdate(linkedUser.id, { email: targetEmail });
    }

    const studentName = `${admission.firstName || ''} ${admission.lastName || ''}`.trim() || 'Admitted Student';
    const password = admission.studentPassword;

    const emailResult = await sendStudentAdmissionCredentialsEmail({
      toEmail: targetEmail,
      studentName,
      applicationNo: admission.applicationNo,
      studentId: admission.studentId,
      password,
      stream: admission.stream,
      targetClass: admission.targetClass,
      centre: admission.centre || 'Vijay Nagar Main Campus, Indore',
      portalUrl: req.body.portalUrl || process.env.MAIN_WEBSITE_URL || 'https://rankerspath.co.in/'
    });

    return res.json({
      success: true,
      message: emailResult.message,
      data: {
        admissionId: admission.id,
        studentId: admission.studentId,
        password,
        email: targetEmail,
        emailSent: Boolean(emailResult.emailSent),
        emailStatusMessage: emailResult.message
      }
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Admin: Create an in-person / offline walk-in admission directly from Admin Desk
 * Endpoint: POST /api/admissions/admin-create
 */
async function createOfflineAdmission(req, res, next) {
  try {
    const payload = req.body || {};
    let firstName = payload.firstName;
    let lastName = payload.lastName || '';

    if (!firstName && (payload.studentName || payload.fullName)) {
      const parts = String(payload.studentName || payload.fullName).trim().split(/\s+/);
      firstName = parts[0];
      lastName = parts.slice(1).join(' ') || lastName;
    }

    const effectiveMobile = String(payload.studentMobile || payload.parentMobile || payload.mobile || '').trim();
    const cleanEmail = String(payload.email || '').trim().toLowerCase();

    if (!firstName || !effectiveMobile) {
      return res.status(400).json({
        success: false,
        message: 'Student Name and Mobile Number are mandatory for offline admission.'
      });
    }

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: 'A valid Student Email ID is mandatory so login credentials can be created and sent.'
      });
    }

    const applicationNo = generateApplicationNumber();
    const today = new Date().toISOString().split('T')[0];

    const admissionRecord = {
      applicationNo,
      registrationNo: (payload.registrationNo || '').trim(),
      receiptNo: (payload.receiptNo || '').trim(),
      date: payload.date || today,
      photoUrl: payload.photoUrl || '',
      documents: payload.documents || {},
      stream: payload.stream || 'NEET',
      targetClass: payload.targetClass || 'XI studying',
      firstName: String(firstName).trim(),
      lastName: String(lastName || '').trim(),
      studentName: `${String(firstName).trim()} ${String(lastName || '').trim()}`.trim(),
      fatherName: String(payload.fatherName || '').trim(),
      motherName: String(payload.motherName || '').trim(),
      dob: payload.dob || '',
      gender: payload.gender || 'Male',
      category: payload.category || 'GEN',
      nationality: payload.nationality || 'Indian',
      address: String(payload.address || '').trim(),
      city: String(payload.city || 'Indore').trim(),
      state: String(payload.state || 'Madhya Pradesh').trim(),
      pin: String(payload.pin || '').trim(),
      parentMobile: String(payload.parentMobile || '').trim(),
      studentMobile: String(payload.studentMobile || effectiveMobile).trim(),
      smsMobile: String(payload.smsMobile || payload.studentMobile || effectiveMobile).trim(),
      email: cleanEmail,
      schoolName: String(payload.schoolName || '').trim(),
      examBoard: payload.examBoard || 'CBSE',
      scholarshipEligibility: payload.scholarshipEligibility || '0%',
      source: payload.source || 'Offline Centre Walk-In',
      place: String(payload.place || 'Indore').trim(),
      declarationAccepted: true,
      status: payload.approveImmediately === false ? (payload.status || 'VERIFIED') : 'APPROVED',
      centre: payload.centre || 'Vijay Nagar Main Campus',
      counsellorName: payload.counsellorName || req.user?.fullName || 'Offline Admissions Desk',
      promotionsExecutive: payload.promotionsExecutive || '',
      feePaymentMode: payload.feePaymentMode || 'Instalment',
      amount: payload.amount ? String(payload.amount) : '',
      instalment1Paid: payload.instalment1Paid ? String(payload.instalment1Paid) : (payload.amount ? String(payload.amount) : ''),
      officeRemarks: payload.officeRemarks || 'Offline in-person admission created directly from Admin Panel.'
    };

    const rsatList = collections.rsatRegistrations.find();
    const rankxList = collections.rankXRegistrations.find();
    const attr = computeAdmissionAttribution(admissionRecord, { rsatList, rankxList });
    const requestedSource = payload.admissionSource && payload.admissionSource !== 'AUTO' ? payload.admissionSource : null;
    admissionRecord.admissionSource = requestedSource
      ? normalizeSource(requestedSource, attr.detectedSource)
      : attr.detectedSource;

    let savedDoc = collections.admissions.create(admissionRecord);
    let generatedCredentials = null;

    if (payload.approveImmediately !== false) {
      const provisioned = await provisionApprovedStudentCredentials(savedDoc, {
        email: cleanEmail,
        admissionSource: admissionRecord.admissionSource,
        sendEmail: payload.sendEmail !== false,
        portalUrl: payload.portalUrl
      });
      savedDoc = provisioned.updatedAdm;
      generatedCredentials = provisioned.credentials;
    }

    return res.status(201).json({
      success: true,
      message: generatedCredentials
        ? 'Offline admission recorded, student enrolled, and login credentials generated!'
        : 'Offline admission recorded cleanly!',
      data: savedDoc,
      generatedCredentials
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  submitAdmission,
  createOfflineAdmission,
  getAllAdmissions,
  getAdmissionById,
  updateAdmission,
  deleteAdmission,
  exportAdmissionsCsv,
  generateStudentCredentials,
  sendAdmissionCredentialsEmailHandler
};
