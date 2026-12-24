const QRCode = require('qrcode');

function sanitizeHexColor(color, fallback) {
  const value = String(color || '').trim();
  return /^#[0-9a-fA-F]{6}$/.test(value) ? value : fallback;
}

/**
 * Generate Base64 Data URL for a digital admit card QR code
 */
async function generateAdmitCardQR(payload) {
  try {
    const dataString = typeof payload === 'object' ? JSON.stringify(payload) : String(payload);
    const qrDataUrl = await QRCode.toDataURL(dataString, {
      errorCorrectionLevel: 'H',
      margin: 2,
      width: 256,
      color: {
        dark: '#0B1B3D', // Match brand navy
        light: '#FFFFFF'
      }
    });
    return qrDataUrl;
  } catch (err) {
    console.error('Error generating QR code:', err.message);
    return null;
  }
}

/**
 * Generate high-resolution PNG Data URL and scalable SVG markup for pamphlets, hoardings & sharing
 */
async function generateStudioQrAssets({
  url,
  darkColor = '#0B1B3D',
  lightColor = '#FFFFFF',
  width = 1024
}) {
  const cleanUrl = String(url || '').trim();
  if (!cleanUrl) {
    const err = new Error('Target URL is required for QR generation');
    err.statusCode = 400;
    throw err;
  }

  const dark = sanitizeHexColor(darkColor, '#0B1B3D');
  const light = sanitizeHexColor(lightColor, '#FFFFFF');
  const safeWidth = Math.min(Math.max(Number(width) || 1024, 256), 2048);

  const [pngDataUrl, svgMarkup] = await Promise.all([
    QRCode.toDataURL(cleanUrl, {
      errorCorrectionLevel: 'H',
      margin: 2,
      width: safeWidth,
      color: { dark, light }
    }),
    QRCode.toString(cleanUrl, {
      type: 'svg',
      errorCorrectionLevel: 'H',
      margin: 2,
      color: { dark, light }
    })
  ]);

  return { pngDataUrl, svgMarkup };
}

module.exports = {
  generateAdmitCardQR,
  generateStudioQrAssets
};
