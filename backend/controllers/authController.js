const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { collections } = require('../config/db');
const { ROLES } = require('../config/constants');
const { sendOtp, verifyOtp } = require('../services/smsService');
const {
  sendAdminPasswordOtp,
  verifyAdminEmailOtp,
  clearAdminEmailOtp,
  sendStudentPasswordOtp,
  verifyStudentEmailOtp,
  clearStudentEmailOtp
} = require('../services/emailService');
const { successResponse, errorResponse } = require('../utils/apiResponse');
const { JWT_SECRET } = require('../middlewares/authMiddleware');

const STAFF_ROLES = new Set(['admin', 'superadmin', 'faculty', 'teacher', 'staff']);

function isStaffOrAdminUser(user) {
  if (!user) return false;
  return STAFF_ROLES.has(String(user.role || '').trim().toLowerCase());
}

/**
 * Send OTP to Mobile
 */
async function requestOtp(req, res, next) {
  try {
    const { mobile, purpose = 'LOGIN' } = req.body;
    if (!mobile) {
      return errorResponse(res, 'Mobile number is required', 400);
    }

    const result = await sendOtp(mobile, purpose);
    return successResponse(res, result.message, { devOtp: result.devOtp });
  } catch (err) {
    return errorResponse(res, err.message, 400);
  }
}

/**
 * Verify OTP & Login / Auto-Register Student
 */
async function verifyOtpAndLogin(req, res, next) {
  try {
    const { mobile, otp, fullName, targetClass, targetStream, schoolName } = req.body;
    const cleanMobile = String(mobile).replace(/\D/g, '').slice(-10);

    const verification = verifyOtp(cleanMobile, otp);
    if (!verification.verified) {
      return errorResponse(res, verification.message, 400);
    }

    // Find or create user (never log in an Admin/Faculty account as a Student)
    const usersWithMobile = collections.users.find().filter(
      u => u.mobile && String(u.mobile).replace(/\D/g, '').slice(-10) === cleanMobile
    );
    let user = usersWithMobile.find(u => !isStaffOrAdminUser(u)) || null;
    if (!user && usersWithMobile.some(isStaffOrAdminUser)) {
      return errorResponse(res, 'Admin / Faculty accounts cannot log in on the Student Portal. Please use the Admin Panel.', 403);
    }
    let isNewUser = false;

    if (!user) {
      isNewUser = true;
      user = collections.users.create({
        mobile: cleanMobile,
        fullName: fullName || 'Rankers Student',
        role: ROLES.STUDENT,
        targetClass: targetClass || 'Class 11',
        targetStream: targetStream || 'NEET',
        schoolName: schoolName || '',
        verifiedAt: new Date().toISOString()
      });
    }

    // Generate JWT
    const token = jwt.sign(
      {
        id: user.id,
        mobile: user.mobile,
        fullName: user.fullName,
        role: user.role
      },
      JWT_SECRET,
      { expiresIn: '60d' }
    );

    return successResponse(res, 'Login successful', {
      token,
      isNewUser,
      user: {
        id: user.id,
        fullName: user.fullName,
        mobile: user.mobile,
        role: user.role,
        targetClass: user.targetClass,
        targetStream: user.targetStream
      }
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Password Login for Admin and Faculty
 */
async function staffLogin(req, res, next) {
  try {
    const email = req.body.email || req.body.identifier;
    const { password } = req.body;

    if (!email || !password) {
      return errorResponse(res, 'Email and password are required', 400);
    }

    const cleanEmail = email.toLowerCase().trim();

    // Default Super-Admin definitions
    const DEFAULT_ADMINS = [
      {
        email: 'rankerspath.edu@gmail.com',
        fullName: 'Rankers Path Admin',
        mobile: '9131435511',
        defaultPass: 'Rankerspath@321'
      },
      {
        email: 'omjeejob@gmail.com',
        fullName: 'Om Jee Pal (Super Admin)',
        mobile: '8707258045',
        defaultPass: 'Rankerspath@Om321'
      }
    ];

    let staff = collections.users.findOne({ email: cleanEmail });

    // Seed designated production admin if missing
    if (!staff) {
      const adminDef = DEFAULT_ADMINS.find(a => a.email === cleanEmail);
      if (adminDef) {
        const hashedPassword = await bcrypt.hash(adminDef.defaultPass, 10);
        staff = collections.users.create({
          email: adminDef.email,
          fullName: adminDef.fullName,
          role: ROLES.ADMIN,
          mobile: adminDef.mobile,
          password: hashedPassword
        });
      }
    }

    if (!staff || (staff.role !== ROLES.ADMIN && staff.role !== ROLES.FACULTY && staff.role !== 'staff')) {
      return errorResponse(res, 'Invalid email or password', 401);
    }

    const isMatch = await bcrypt.compare(password, staff.password);
    if (!isMatch) {
      return errorResponse(res, 'Invalid email or password', 401);
    }

    const token = jwt.sign(
      {
        id: staff.id,
        email: staff.email,
        fullName: staff.fullName,
        role: staff.role
      },
      JWT_SECRET,
      { expiresIn: '30d' }
    );

    return successResponse(res, 'Staff login successful', {
      token,
      user: {
        id: staff.id,
        fullName: staff.fullName,
        email: staff.email,
        role: staff.role
      }
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Student ID & Password Login for Enrolled Students
 * Endpoint: POST /api/auth/student-id-login
 * Student ID format: Rankers@XXXX (e.g., Rankers@1001)
 */
async function studentIdLogin(req, res, next) {
  try {
    const { studentId, password } = req.body;

    if (!studentId || !password) {
      return errorResponse(res, 'Student ID (e.g. Rankers@1001) and password are required', 400);
    }

    const cleanId = String(studentId).trim();

    // Look for student user only (exclude Admin / Faculty accounts)
    const allUsers = collections.users.find();
    const studentUsers = allUsers.filter(u => !isStaffOrAdminUser(u));
    let user = studentUsers.find(u =>
      (u.studentId && u.studentId.toLowerCase() === cleanId.toLowerCase()) ||
      (u.rollNumber && u.rollNumber.toLowerCase() === cleanId.toLowerCase()) ||
      (u.email && u.email.toLowerCase() === cleanId.toLowerCase()) ||
      (u.mobile && u.mobile === cleanId)
    );

    if (!user) {
      const matchedStaff = allUsers.find(u =>
        isStaffOrAdminUser(u) && (
          (u.email && u.email.toLowerCase() === cleanId.toLowerCase()) ||
          (u.mobile && u.mobile === cleanId)
        )
      );
      if (matchedStaff) {
        return errorResponse(res, 'Admin / Faculty accounts cannot log in on the Enrolled Student Portal. Please use the Admin Panel.', 403);
      }
    }

    // Also look up in admissions collection if credentials were generated there
    if (!user) {
      const allAdm = collections.admissions.find();
      const adm = allAdm.find(a =>
        a.studentId && a.studentId.toLowerCase() === cleanId.toLowerCase()
      );
      if (adm) {
        const admMob = adm.studentMobile || adm.parentMobile;
        user = studentUsers.find(u => u.mobile && admMob && u.mobile === admMob) || null;
        if (!user) {
          user = collections.users.create({
            fullName: `${adm.firstName} ${adm.lastName}`.trim(),
            mobile: admMob || '',
            email: (adm.email || '').trim().toLowerCase(),
            role: ROLES.STUDENT,
            isEnrolled: true,
            studentId: adm.studentId,
            password: adm.studentPassword || password,
            targetClass: adm.targetClass,
            targetStream: adm.stream,
            centreName: adm.centre || 'Vijay Nagar Main Campus',
            admissionNo: adm.applicationNo
          });
        } else {
          user = collections.users.findByIdAndUpdate(user.id, {
            isEnrolled: true,
            studentId: adm.studentId,
            password: user.password || adm.studentPassword || password
          });
        }
      }
    }

    if (!user) {
      return errorResponse(res, `No enrolled student found with Student ID "${cleanId}". Please check your ID or contact admissions desk.`, 401);
    }

    // Verify password: check bcrypt or plain text match
    let isMatch = false;
    if (user.password) {
      if (user.password.startsWith('$2a$') || user.password.startsWith('$2b$')) {
        isMatch = await bcrypt.compare(password, user.password);
      } else {
        isMatch = (user.password === password);
      }
    }

    if (!isMatch) {
      return errorResponse(res, 'Incorrect password. Please verify and try again.', 401);
    }

    // Enrolled Student ID Login is restricted strictly to enrolled students
    const hasEnrolledAccess = Boolean(
      user.isEnrolled === true ||
      (user.studentId && String(user.studentId).toUpperCase().startsWith('RANKERS@'))
    );
    if (!hasEnrolledAccess) {
      return errorResponse(
        res,
        'Enrolled Student Portal is accessible only after Admission Approval.',
        403
      );
    }

    const token = jwt.sign(
      {
        id: user.id,
        studentId: user.studentId || cleanId,
        mobile: user.mobile,
        fullName: user.fullName,
        role: user.role,
        isEnrolled: true
      },
      JWT_SECRET,
      { expiresIn: '60d' }
    );

    return successResponse(res, 'Enrolled student login successful', {
      token,
      user: {
        id: user.id,
        fullName: user.fullName,
        mobile: user.mobile,
        email: user.email,
        studentId: user.studentId || cleanId,
        isEnrolled: true,
        role: user.role || 'student',
        targetClass: user.targetClass || 'Class 11',
        targetStream: user.targetStream || 'NEET',
        centreName: user.centreName || 'Vijay Nagar Main Campus',
        batchName: user.batchName || `${user.targetStream || 'NEET'} Achiever Batch 2026-27`
      }
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Get Current Authenticated Profile
 */
async function getCurrentUser(req, res, next) {
  try {
    if (req.user && req.user.id === 'admin-1' && req.user.role === 'admin') {
      return successResponse(res, 'Profile retrieved', {
        id: 'admin-1',
        fullName: req.user.fullName || 'Super Administrator',
        role: 'admin'
      });
    }
    const user = collections.users.findById(req.user.id);
    if (!user) {
      return errorResponse(res, 'User not found', 404);
    }

    return successResponse(res, 'Profile retrieved', {
      id: user.id,
      fullName: user.fullName,
      mobile: user.mobile,
      email: user.email,
      studentId: user.studentId,
      isEnrolled: Boolean(user.isEnrolled),
      role: user.role,
      targetClass: user.targetClass,
      targetStream: user.targetStream,
      centreName: user.centreName
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Student Email & Password Signup (used in RSAT / RANKEX / Portal)
 * Endpoint: POST /api/auth/student-email-signup
 */
async function studentEmailSignup(req, res, next) {
  try {
    const { fullName, email, mobile, password, targetStream = 'NEET', targetClass = 'Class 11', originExam = 'PORTAL' } = req.body;

    if (!email || !password || !fullName || !mobile) {
      return errorResponse(res, 'Full Name, Email, Mobile, and Password are required', 400);
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const cleanMobile = String(mobile).replace(/\D/g, '').slice(-10);

    if (password.length < 6) {
      return errorResponse(res, 'Password must be at least 6 characters', 400);
    }

    // Case-insensitive email duplicate check
    const existingByEmail = collections.users
      .find()
      .find((u) => u.email && String(u.email).trim().toLowerCase() === cleanEmail);
    if (existingByEmail) {
      return errorResponse(res, 'An account already exists with this email. Please log in instead.', 409);
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user
    const newUser = collections.users.create({
      fullName: String(fullName).trim(),
      email: cleanEmail,
      mobile: cleanMobile,
      password: hashedPassword,
      role: ROLES.STUDENT,
      targetStream,
      targetClass,
      originExam,
      signupAt: new Date().toISOString(),
      lastLoginAt: new Date().toISOString()
    });

    // Auto-record funnel lead in the respective exam collection
    let rsatReg = null;
    if (originExam === 'RSAT') {
      rsatReg = collections.rsatRegistrations.findOne({ studentId: newUser.id }) ||
                collections.rsatRegistrations.findOne({ mobile: cleanMobile });
      if (!rsatReg) {
        const regCount = collections.rsatRegistrations.countDocuments() + 1;
        rsatReg = collections.rsatRegistrations.create({
          studentId: newUser.id,
          rollNumber: `RSAT-2026-${String(regCount).padStart(4, '0')}`,
          studentName: newUser.fullName,
          mobile: cleanMobile,
          email: cleanEmail,
          targetClass,
          stream: targetStream,
          funnelStatus: '1_SIGNED_UP_ONLY',
          status: 'REGISTERED_PENDING_PAYMENT',
          feePaid: 0,
          paymentStatus: 'PENDING',
          registeredAt: new Date().toISOString()
        });
      }
    } else if (originExam === 'RANKEX') {
      const existingRankX = collections.rankXRegistrations.findOne({ studentId: newUser.id }) ||
                            collections.rankXRegistrations.findOne({ mobile: cleanMobile });
      if (!existingRankX) {
        const regCount = collections.rankXRegistrations.countDocuments() + 1;
        collections.rankXRegistrations.create({
          studentId: newUser.id,
          rollNumber: `RPX-2027-${String(regCount).padStart(4, '0')}`,
          studentName: newUser.fullName,
          mobile: cleanMobile,
          email: cleanEmail,
          targetClass,
          stream: targetStream,
          funnelStatus: '1_SIGNED_UP_ONLY',
          paymentStatus: 'PENDING',
          attendanceStatus: 'PENDING',
          feePaid: 0,
          examMode: 'OFFLINE',
          centreName: 'Vijay Nagar Main Campus, Indore',
          registeredAt: new Date().toISOString()
        });
      }
    }

    const token = jwt.sign(
      {
        id: newUser.id,
        email: newUser.email,
        mobile: newUser.mobile,
        fullName: newUser.fullName,
        role: newUser.role
      },
      JWT_SECRET,
      { expiresIn: '60d' }
    );

    return successResponse(res, 'Account created successfully', {
      token,
      user: {
        id: newUser.id,
        fullName: newUser.fullName,
        email: newUser.email,
        mobile: newUser.mobile,
        role: newUser.role,
        targetClass: newUser.targetClass,
        targetStream: newUser.targetStream,
        originExam: newUser.originExam,
        rollNumber: rsatReg ? rsatReg.rollNumber : undefined,
        isPaid: Boolean(rsatReg && rsatReg.paymentStatus === 'PAID'),
        paymentStatus: rsatReg ? rsatReg.paymentStatus : 'PENDING'
      }
    });
  } catch (err) {
    next(err);
  }
}

function findStudentUserByIdentifier(identifier) {
  const clean = String(identifier || '').trim().toLowerCase();
  if (!clean) return { user: null, isStaffConflict: false };
  const cleanMobile = clean.replace(/\D/g, '').slice(-10);
  const allUsers = collections.users.find();
  const studentUsers = allUsers.filter((u) => !isStaffOrAdminUser(u));

  let user = studentUsers.find(
    (u) =>
      (u.email && String(u.email).trim().toLowerCase() === clean) ||
      (u.studentId && String(u.studentId).trim().toLowerCase() === clean) ||
      (cleanMobile.length === 10 &&
        u.mobile &&
        String(u.mobile).replace(/\D/g, '').slice(-10) === cleanMobile)
  );

  // Fallback: if email was entered on an admission record, resolve linked student user via studentId or mobile
  if (!user && clean.includes('@')) {
    const adm = collections.admissions
      .find()
      .find((a) => a.email && String(a.email).trim().toLowerCase() === clean);
    if (adm) {
      const admMobile = String(adm.studentMobile || adm.parentMobile || '')
        .replace(/\D/g, '')
        .slice(-10);
      user = studentUsers.find(
        (u) =>
          (adm.studentId && u.studentId && u.studentId.toLowerCase() === adm.studentId.toLowerCase()) ||
          (admMobile.length === 10 &&
            u.mobile &&
            String(u.mobile).replace(/\D/g, '').slice(-10) === admMobile)
      );
      if (user && !user.email) {
        user = collections.users.findByIdAndUpdate(user.id, { email: clean });
      }
    }
  }

  if (user) {
    return { user, isStaffConflict: false };
  }

  const matchedStaff = allUsers.find(
    (u) =>
      isStaffOrAdminUser(u) &&
      ((u.email && String(u.email).trim().toLowerCase() === clean) ||
        (cleanMobile.length === 10 &&
          u.mobile &&
          String(u.mobile).replace(/\D/g, '').slice(-10) === cleanMobile))
  );

  return { user: null, isStaffConflict: Boolean(matchedStaff) };
}

/**
 * Student Email & Password Login (used in RSAT / RANKEX / Portal)
 * Endpoint: POST /api/auth/student-email-login
 */
async function studentEmailLogin(req, res, next) {
  try {
    const { email, password, originExam = 'PORTAL' } = req.body;

    if (!email || !password) {
      return errorResponse(res, 'Email or Student ID and password are required', 400);
    }

    const { user, isStaffConflict } = findStudentUserByIdentifier(email);

    if (isStaffConflict) {
      return errorResponse(res, 'Admin / Faculty accounts cannot log in on the Student Portal. Please use the Admin Panel.', 403);
    }

    if (!user) {
      return errorResponse(res, 'No student account found with this email or Student ID.', 404);
    }

    // Verify password
    let isMatch = false;
    if (user.password) {
      if (user.password.startsWith('$2a$') || user.password.startsWith('$2b$')) {
        isMatch = await bcrypt.compare(password, user.password);
      } else {
        isMatch = (user.password === password);
      }
    }

    if (!isMatch) {
      return errorResponse(res, 'Incorrect password. Please verify and try again.', 401);
    }

    // Enrolled Student Portal (originExam === 'PORTAL') is restricted strictly to enrolled students
    const hasEnrolledAccess = Boolean(
      user.isEnrolled === true ||
      (user.studentId && String(user.studentId).toUpperCase().startsWith('RANKERS@'))
    );
    if (String(originExam || 'PORTAL').toUpperCase() === 'PORTAL' && !hasEnrolledAccess) {
      return errorResponse(
        res,
        'Enrolled Student Portal is accessible only after Admission Approval. Non-enrolled students can use the RSAT / RANKEX Exam Portals.',
        403
      );
    }

    // Update lastLoginAt
    collections.users.findByIdAndUpdate(user.id, {
      lastLoginAt: new Date().toISOString(),
      ...(originExam && !user.originExam ? { originExam } : {})
    });

    // Ensure candidate lead exists in exam collection if logging in from exam modal
    let rsatReg = null;
    if (originExam === 'RSAT') {
      rsatReg = collections.rsatRegistrations.findOne({ studentId: user.id }) ||
                collections.rsatRegistrations.findOne({ mobile: user.mobile });
      if (!rsatReg) {
        const regCount = collections.rsatRegistrations.countDocuments() + 1;
        rsatReg = collections.rsatRegistrations.create({
          studentId: user.id,
          rollNumber: `RSAT-2026-${String(regCount).padStart(4, '0')}`,
          studentName: user.fullName,
          mobile: user.mobile,
          email: user.email,
          targetClass: user.targetClass,
          stream: user.targetStream,
          funnelStatus: '1_SIGNED_UP_ONLY',
          status: 'REGISTERED_PENDING_PAYMENT',
          feePaid: 0,
          paymentStatus: 'PENDING',
          registeredAt: new Date().toISOString()
        });
      }
    } else if (originExam === 'RANKEX') {
      const existingRankX = collections.rankXRegistrations.findOne({ studentId: user.id }) ||
                            collections.rankXRegistrations.findOne({ mobile: user.mobile });
      if (!existingRankX) {
        const regCount = collections.rankXRegistrations.countDocuments() + 1;
        collections.rankXRegistrations.create({
          studentId: user.id,
          rollNumber: `RPX-2027-${String(regCount).padStart(4, '0')}`,
          studentName: user.fullName,
          mobile: user.mobile,
          email: user.email,
          targetClass: user.targetClass,
          stream: user.targetStream,
          funnelStatus: '1_SIGNED_UP_ONLY',
          paymentStatus: 'PENDING',
          attendanceStatus: 'PENDING',
          feePaid: 0,
          examMode: 'OFFLINE',
          centreName: 'Vijay Nagar Main Campus, Indore',
          registeredAt: new Date().toISOString()
        });
      }
    }

    const token = jwt.sign(
      {
        id: user.id,
        email: user.email,
        mobile: user.mobile,
        fullName: user.fullName,
        role: user.role
      },
      JWT_SECRET,
      { expiresIn: '60d' }
    );

    return successResponse(res, 'Login successful', {
      token,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        mobile: user.mobile,
        studentId: user.studentId,
        isEnrolled: hasEnrolledAccess,
        role: user.role,
        targetClass: user.targetClass,
        targetStream: user.targetStream,
        originExam: user.originExam || originExam,
        rollNumber: rsatReg ? rsatReg.rollNumber : undefined,
        isPaid: Boolean(rsatReg && rsatReg.paymentStatus === 'PAID'),
        paymentStatus: rsatReg ? rsatReg.paymentStatus : 'PENDING'
      }
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Request 5-digit OTP for Admin Password Reset
 * Endpoint: POST /api/auth/admin-forgot-password/request-otp
 */
async function requestAdminPasswordResetOtp(req, res, next) {
  try {
    const { email } = req.body;
    if (!email) {
      return errorResponse(res, 'Administrator email address is required', 400);
    }

    const cleanEmail = String(email).trim().toLowerCase();

    const DEFAULT_ADMINS = [
      {
        email: 'rankerspath.edu@gmail.com',
        fullName: 'Rankers Path Admin',
        mobile: '9131435511',
        defaultPass: 'Rankerspath@321'
      },
      {
        email: 'omjeejob@gmail.com',
        fullName: 'Om Jee Pal (Super Admin)',
        mobile: '8707258045',
        defaultPass: 'Rankerspath@Om321'
      }
    ];

    let staff = collections.users.findOne({ email: cleanEmail });

    if (!staff) {
      const adminDef = DEFAULT_ADMINS.find(a => a.email === cleanEmail);
      if (adminDef) {
        const hashedPassword = await bcrypt.hash(adminDef.defaultPass, 10);
        staff = collections.users.create({
          email: adminDef.email,
          fullName: adminDef.fullName,
          role: ROLES.ADMIN,
          mobile: adminDef.mobile,
          password: hashedPassword
        });
      }
    }

    if (!staff || staff.role !== ROLES.ADMIN) {
      return errorResponse(res, 'No administrator account found with this email address.', 404);
    }

    const result = await sendAdminPasswordOtp(staff.email, staff.fullName || 'Administrator');
    return successResponse(res, result.message, {
      email: staff.email,
      devOtp: result.devOtp
    });
  } catch (err) {
    return errorResponse(res, err.message, 400);
  }
}

/**
 * Verify 5-digit OTP & Reset Admin Password
 * Endpoint: POST /api/auth/admin-forgot-password/reset-password
 */
async function resetAdminPassword(req, res, next) {
  try {
    const { email, otp, newPassword, confirmPassword } = req.body;

    if (!email || !otp || !newPassword || !confirmPassword) {
      return errorResponse(res, 'All fields (email, 5-digit OTP, new password, confirm password) are required', 400);
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const cleanOtp = String(otp).trim();

    if (cleanOtp.length !== 5) {
      return errorResponse(res, 'Please enter a valid 5-digit OTP', 400);
    }

    if (newPassword !== confirmPassword) {
      return errorResponse(res, 'New password and confirm password do not match', 400);
    }

    if (newPassword.length < 6) {
      return errorResponse(res, 'Password must be at least 6 characters long', 400);
    }

    // Verify 5-digit OTP
    const verification = verifyAdminEmailOtp(cleanEmail, cleanOtp);
    if (!verification.verified) {
      return errorResponse(res, verification.message, 400);
    }

    // Find staff
    let staff = collections.users.findOne({ email: cleanEmail });
    if (!staff) {
      return errorResponse(res, 'Administrator account not found', 404);
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Update user record in database
    collections.users.findByIdAndUpdate(staff.id, {
      password: hashedPassword,
      updatedAt: new Date().toISOString()
    });

    // Invalidate OTP so it cannot be reused
    clearAdminEmailOtp(cleanEmail);

    console.log(`🔐 Admin password successfully updated for: ${cleanEmail}`);

    return successResponse(res, 'Password has been updated successfully! Please log in with your updated password.', {
      email: cleanEmail
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Request 5-digit OTP for Student Password Reset
 * Endpoint: POST /api/auth/student-forgot-password/request-otp
 */
async function requestStudentPasswordResetOtp(req, res, next) {
  try {
    const { email } = req.body;
    if (!email) {
      return errorResponse(res, 'Student registered email address is required', 400);
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const { user: student, isStaffConflict } = findStudentUserByIdentifier(cleanEmail);

    if (isStaffConflict) {
      return errorResponse(res, 'Admin / Faculty passwords cannot be reset from the Student Portal. Please use Admin Panel Forgot Password.', 403);
    }

    if (!student) {
      return errorResponse(res, 'No student account found with this email or Student ID. Please verify or contact Admin.', 404);
    }

    const targetEmail = String(student.email || cleanEmail).trim().toLowerCase();
    if (!targetEmail.includes('@')) {
      return errorResponse(res, 'No valid email associated with this student account. Please contact coaching admin.', 400);
    }

    const result = await sendStudentPasswordOtp(targetEmail, student.fullName || 'Student');
    return successResponse(res, result.message, {
      email: targetEmail,
      emailSent: Boolean(result.emailSent),
      devOtp: result.devOtp
    });
  } catch (err) {
    return errorResponse(res, err.message, 400);
  }
}

/**
 * Verify 5-digit OTP & Reset Student Password
 * Endpoint: POST /api/auth/student-forgot-password/reset-password
 */
async function resetStudentPassword(req, res, next) {
  try {
    const { email, otp, newPassword, confirmPassword } = req.body;

    if (!email || !otp || !newPassword || !confirmPassword) {
      return errorResponse(res, 'All fields (email, 5-digit OTP, new password, confirm password) are required', 400);
    }

    const cleanInput = String(email).trim().toLowerCase();
    const cleanOtp = String(otp).trim();

    if (cleanOtp.length !== 5) {
      return errorResponse(res, 'Please enter a valid 5-digit OTP', 400);
    }

    if (newPassword !== confirmPassword) {
      return errorResponse(res, 'New password and confirm password do not match', 400);
    }

    if (newPassword.length < 6) {
      return errorResponse(res, 'Password must be at least 6 characters long', 400);
    }

    const { user: student, isStaffConflict } = findStudentUserByIdentifier(cleanInput);
    if (isStaffConflict) {
      return errorResponse(res, 'Admin / Faculty passwords cannot be reset from the Student Portal.', 403);
    }
    if (!student) {
      return errorResponse(res, 'Student account not found', 404);
    }

    const targetEmail = String(student.email || cleanInput).trim().toLowerCase();

    // Verify 5-digit OTP
    const verification = verifyStudentEmailOtp(targetEmail, cleanOtp);
    if (!verification.verified) {
      return errorResponse(res, verification.message, 400);
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Update user record in database
    collections.users.findByIdAndUpdate(student.id, {
      password: hashedPassword,
      updatedAt: new Date().toISOString()
    });

    // Clear stale plain password on matching admission record if present
    if (student.studentId) {
      const linkedAdm = collections.admissions.findOne({ studentId: student.studentId });
      if (linkedAdm && linkedAdm.studentPassword) {
        collections.admissions.findByIdAndUpdate(linkedAdm.id, { studentPassword: '' });
      }
    }

    // Invalidate OTP so it cannot be reused
    clearStudentEmailOtp(targetEmail);

    console.log(`🎓 Student password successfully updated for: ${targetEmail}`);

    return successResponse(res, 'Password updated successfully! Please log in with your updated password.', {
      email: targetEmail
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Logged-in Student: Change Password using Current Password
 * Endpoint: POST /api/auth/student-change-password
 */
async function changeStudentPassword(req, res, next) {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (!currentPassword || !newPassword || !confirmPassword) {
      return errorResponse(res, 'Current password, new password, and confirm password are required', 400);
    }

    if (newPassword !== confirmPassword) {
      return errorResponse(res, 'New password and confirm password do not match', 400);
    }

    if (String(newPassword).length < 6) {
      return errorResponse(res, 'New password must be at least 6 characters long', 400);
    }

    const user = collections.users.findById(req.user.id);
    if (!user) {
      return errorResponse(res, 'Student account not found', 404);
    }

    let isMatch = false;
    if (user.password) {
      if (user.password.startsWith('$2a$') || user.password.startsWith('$2b$')) {
        isMatch = await bcrypt.compare(String(currentPassword), user.password);
      } else {
        isMatch = user.password === String(currentPassword);
      }
    }

    if (!isMatch) {
      return errorResponse(res, 'Current password is incorrect. If you forgot it, use Forgot Password with Email OTP.', 401);
    }

    const hashedPassword = await bcrypt.hash(String(newPassword), 10);
    collections.users.findByIdAndUpdate(user.id, {
      password: hashedPassword,
      updatedAt: new Date().toISOString()
    });

    if (user.studentId) {
      const linkedAdm = collections.admissions.findOne({ studentId: user.studentId });
      if (linkedAdm && linkedAdm.studentPassword) {
        collections.admissions.findByIdAndUpdate(linkedAdm.id, { studentPassword: '' });
      }
    }

    return successResponse(res, 'Your password has been changed successfully!');
  } catch (err) {
    next(err);
  }
}

/**
 * Logged-in Student: Update Registered Email ID (and sync to Admission/Exam records)
 * Endpoint: PUT /api/auth/student-update-email
 */
async function updateStudentEmail(req, res, next) {
  try {
    const user = collections.users.findById(req.user.id);
    if (!user) {
      return errorResponse(res, 'Student account not found', 404);
    }
    if (isStaffOrAdminUser(user)) {
      return errorResponse(res, 'Admin / Faculty emails cannot be updated from the Student Portal.', 403);
    }

    const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return errorResponse(res, 'Please enter a valid Email ID.', 400);
    }

    const conflictUser = collections.users
      .find()
      .find(
        (u) =>
          u.id !== user.id &&
          u.email &&
          String(u.email).trim().toLowerCase() === cleanEmail
      );
    if (conflictUser) {
      return errorResponse(res, 'This email address is already linked to another account.', 409);
    }

    const updatedUser = collections.users.findByIdAndUpdate(user.id, {
      email: cleanEmail,
      updatedAt: new Date().toISOString()
    });

    // Sync updated email onto matching Admission, RSAT, and RANKEX records
    const userMob = String(updatedUser.mobile || '').replace(/\D/g, '').slice(-10);
    collections.admissions.find().forEach((adm) => {
      const admMob = String(adm.studentMobile || adm.parentMobile || '').replace(/\D/g, '').slice(-10);
      const idMatch = updatedUser.studentId && adm.studentId && adm.studentId.toLowerCase() === updatedUser.studentId.toLowerCase();
      if (idMatch || (userMob.length === 10 && admMob === userMob)) {
        collections.admissions.findByIdAndUpdate(adm.id, { email: cleanEmail });
      }
    });

    [collections.rsatRegistrations, collections.rankXRegistrations].forEach((col) => {
      if (!col) return;
      col.find().forEach((rec) => {
        const recMob = String(rec.mobile || '').replace(/\D/g, '').slice(-10);
        const idMatch = rec.studentId === updatedUser.id || (updatedUser.studentId && rec.studentId === updatedUser.studentId);
        if (idMatch || (userMob.length === 10 && recMob === userMob)) {
          col.findByIdAndUpdate(rec.id, { email: cleanEmail });
        }
      });
    });

    return successResponse(res, `Email updated to ${cleanEmail} successfully!`, {
      email: cleanEmail,
      user: {
        id: updatedUser.id,
        fullName: updatedUser.fullName,
        email: updatedUser.email,
        mobile: updatedUser.mobile,
        studentId: updatedUser.studentId,
        isEnrolled: Boolean(updatedUser.isEnrolled || updatedUser.studentId),
        role: updatedUser.role,
        targetClass: updatedUser.targetClass,
        targetStream: updatedUser.targetStream
      }
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  requestOtp,
  verifyOtpAndLogin,
  studentIdLogin,
  staffLogin,
  getCurrentUser,
  studentEmailSignup,
  studentEmailLogin,
  requestAdminPasswordResetOtp,
  resetAdminPassword,
  requestStudentPasswordResetOtp,
  resetStudentPassword,
  changeStudentPassword,
  updateStudentEmail
};
