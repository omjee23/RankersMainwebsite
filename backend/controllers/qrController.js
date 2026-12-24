const { collections } = require('../config/db');
const { successResponse, errorResponse } = require('../utils/apiResponse');
const { generateStudioQrAssets } = require('../services/qrCodeService');

function isValidHttpUrl(raw) {
  try {
    const parsed = new URL(String(raw || '').trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch (err) {
    return false;
  }
}

async function listQrCodes(req, res, next) {
  try {
    const items = collections.qrCodes
      .find()
      .slice()
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

    return successResponse(res, 'QR campaigns fetched', items);
  } catch (err) {
    next(err);
  }
}

async function previewQrCode(req, res, next) {
  try {
    const { targetUrl, darkColor, lightColor } = req.body;
    if (!isValidHttpUrl(targetUrl)) {
      return errorResponse(res, 'Please provide a valid URL starting with https:// or http://', 400);
    }

    const assets = await generateStudioQrAssets({
      url: targetUrl,
      darkColor,
      lightColor,
      width: 1024
    });

    return successResponse(res, 'QR preview generated', assets);
  } catch (err) {
    next(err);
  }
}

async function createQrCode(req, res, next) {
  try {
    const {
      title,
      targetType = 'CUSTOM',
      targetUrl,
      refTag = '',
      caption = '',
      darkColor = '#0B1B3D',
      lightColor = '#FFFFFF'
    } = req.body;

    if (!title || !String(title).trim()) {
      return errorResponse(res, 'QR Title / Pamphlet Name is required', 400);
    }
    if (!isValidHttpUrl(targetUrl)) {
      return errorResponse(res, 'Please provide a valid URL starting with https:// or http://', 400);
    }

    const cleanUrl = String(targetUrl).trim();
    const { pngDataUrl, svgMarkup } = await generateStudioQrAssets({
      url: cleanUrl,
      darkColor,
      lightColor,
      width: 1200
    });

    const created = collections.qrCodes.create({
      id: `qr-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
      title: String(title).trim(),
      targetType: String(targetType || 'CUSTOM').toUpperCase(),
      targetUrl: cleanUrl,
      refTag: String(refTag || '').trim(),
      caption: String(caption || '').trim(),
      darkColor,
      lightColor,
      pngDataUrl,
      svgMarkup,
      createdBy: req.user?.fullName || req.user?.email || 'Admin'
    });

    return successResponse(res, 'QR code created & saved successfully', created, 201);
  } catch (err) {
    next(err);
  }
}

async function deleteQrCode(req, res, next) {
  try {
    const deleted = collections.qrCodes.deleteById(req.params.id);
    if (!deleted) {
      return errorResponse(res, 'QR code not found', 404);
    }
    return successResponse(res, 'QR code deleted cleanly');
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listQrCodes,
  previewQrCode,
  createQrCode,
  deleteQrCode
};
