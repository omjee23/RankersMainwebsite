const { collections } = require('../config/db');
const { successResponse, errorResponse } = require('../utils/apiResponse');

const DEFAULT_CMS_CONTENT = {
  bannerNotice: 'Admissions Open for NEET & IIT-JEE 2026-27 | RANKEX Scholarship Test Registrations Open!',
  nextBatchDate: '24 June 2026',
  dropperBatchAlert: 'NEET Dropper Batch starting 24 June 2026. Limited seats per batch (30 students only).',
  instituteQuote: 'Student aur parents ka vishwas — RankersPath banaye har baccha khaas',
  jeeFee: '₹1,10,000 / Year',
  neetFee: '₹1,05,000 / Year',
  foundationFee: '₹55,000 / Year',
  helplinePhone: '9131435511',
  secondaryPhone: '7974546310',
  whatsappNumber: '919131435511',
  email: 'info@rankerspath.in',
  address: 'HQ City Walk, Block A, 129, Scheme No. 54, Near Satya Sai Square, Vijay Nagar, Indore - 452010'
};

/**
 * Public: Get current CMS notices and dynamic settings
 */
async function getCMSContent(req, res, next) {
  try {
    const saved = collections.cmsContent.findOne({ id: 'default-cms' });
    const cms = saved ? { ...DEFAULT_CMS_CONTENT, ...saved } : { id: 'default-cms', ...DEFAULT_CMS_CONTENT };
    return successResponse(res, 'CMS content retrieved', cms);
  } catch (err) {
    next(err);
  }
}

/**
 * Admin: Update CMS content (batch date, notice, fees, phones)
 */
async function updateCMSContent(req, res, next) {
  try {
    const updates = { ...(req.body || {}) };
    delete updates.id;
    delete updates._id;
    delete updates.createdAt;
    delete updates.updatedAt;

    let cms = collections.cmsContent.findOne({ id: 'default-cms' });

    if (cms) {
      cms = collections.cmsContent.findByIdAndUpdate(cms.id, updates);
    } else {
      cms = collections.cmsContent.create({ id: 'default-cms', ...DEFAULT_CMS_CONTENT, ...updates });
    }

    // Keep Courses tuitionFee synced when Admin updates summary fees in Website CMS Manager
    const feeSyncByDomain = {};
    if (typeof updates.jeeFee === 'string' && updates.jeeFee.trim()) {
      feeSyncByDomain['jee-adv'] = updates.jeeFee.trim();
      feeSyncByDomain['jee-main'] = updates.jeeFee.trim();
    }
    if (typeof updates.neetFee === 'string' && updates.neetFee.trim()) {
      feeSyncByDomain['neet-ug'] = updates.neetFee.trim();
    }
    if (typeof updates.foundationFee === 'string' && updates.foundationFee.trim()) {
      feeSyncByDomain['pncf'] = updates.foundationFee.trim();
    }

    if (Object.keys(feeSyncByDomain).length > 0 && collections.courses) {
      const allCourses = collections.courses.find();
      allCourses.forEach((course) => {
        if (course.domainKey && feeSyncByDomain[course.domainKey]) {
          collections.courses.findByIdAndUpdate(course.id, {
            tuitionFee: feeSyncByDomain[course.domainKey]
          });
        }
      });
    }

    return successResponse(res, 'Website content updated successfully!', {
      ...DEFAULT_CMS_CONTENT,
      ...cms
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Public: Submit callback / counseling enquiry from website contact form
 */
async function submitEnquiry(req, res, next) {
  try {
    const rawName = req.body.name || req.body.studentName || '';
    const rawMobile = req.body.mobile || req.body.phone || '';
    const rawStream = req.body.targetStream || req.body.targetCourse || 'NEET';
    const rawMessage = req.body.message || req.body.currentClass || '';
    const cleanMobile = String(rawMobile).replace(/\D/g, '').slice(-10);

    if (!String(rawName).trim()) {
      return errorResponse(res, 'Student full name is required', 400);
    }
    if (cleanMobile.length !== 10) {
      return errorResponse(res, 'Valid 10-digit mobile number is required', 400);
    }

    const saved = collections.enquiries.create({
      name: String(rawName).trim(),
      mobile: cleanMobile,
      targetStream: String(rawStream).trim(),
      message: String(rawMessage).trim(),
      status: 'NEW',
      source: 'WEBSITE_CONTACT_FORM'
    });

    return successResponse(res, 'Callback enquiry received successfully!', saved, 201);
  } catch (err) {
    next(err);
  }
}

/**
 * Admin: List website callback enquiries
 */
async function getEnquiries(req, res, next) {
  try {
    const list = collections.enquiries.find().slice().reverse();
    return successResponse(res, 'Enquiries retrieved', list);
  } catch (err) {
    next(err);
  }
}

/**
 * Admin: Update callback enquiry status or note
 */
async function updateEnquiry(req, res, next) {
  try {
    const { id } = req.params;
    const existing = collections.enquiries.findOne({ id });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Enquiry not found' });
    }
    const allowedStatuses = ['NEW', 'CALLED', 'CONVERTED', 'CLOSED'];
    const updates = {};
    if (req.body.status !== undefined) {
      const normalized = String(req.body.status).trim().toUpperCase();
      if (!allowedStatuses.includes(normalized)) {
        return res.status(400).json({ success: false, message: 'Invalid enquiry status' });
      }
      updates.status = normalized;
    }
    if (req.body.notes !== undefined) {
      updates.notes = String(req.body.notes).trim();
    }
    const updated = collections.enquiries.findByIdAndUpdate(id, updates);
    return successResponse(res, 'Enquiry updated successfully', updated);
  } catch (err) {
    next(err);
  }
}

/**
 * Admin: Delete callback enquiry
 */
async function deleteEnquiry(req, res, next) {
  try {
    const { id } = req.params;
    const removed = collections.enquiries.deleteById(id);
    if (!removed) {
      return res.status(404).json({ success: false, message: 'Enquiry not found' });
    }
    return successResponse(res, 'Enquiry deleted successfully', { id });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getCMSContent,
  updateCMSContent,
  submitEnquiry,
  getEnquiries,
  updateEnquiry,
  deleteEnquiry
};
