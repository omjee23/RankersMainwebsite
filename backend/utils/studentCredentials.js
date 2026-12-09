const crypto = require('crypto');
const { collections } = require('../config/db');

/**
 * Generate a random numeric password with at least 8 digits.
 */
function generateRandomNumericPassword(length = 8) {
  const finalLength = Math.max(8, Number(length) || 8);
  let digits = String(crypto.randomInt(1, 10));
  for (let i = 1; i < finalLength; i += 1) {
    digits += String(crypto.randomInt(0, 10));
  }
  return digits;
}

/**
 * Generate a unique Student ID formatted as Rankers@XXXXX (5 random digits).
 */
function generateUniqueRankersStudentId() {
  const existingIds = new Set();
  const collectId = (doc) => {
    if (!doc) return;
    if (doc.studentId) existingIds.add(String(doc.studentId).trim().toLowerCase());
    if (doc.rollNumber) existingIds.add(String(doc.rollNumber).trim().toLowerCase());
  };

  collections.admissions.find().forEach(collectId);
  collections.users.find().forEach(collectId);

  for (let attempt = 0; attempt < 500; attempt += 1) {
    const candidate = `Rankers@${crypto.randomInt(10000, 100000)}`;
    if (!existingIds.has(candidate.toLowerCase())) {
      return candidate;
    }
  }

  return `Rankers@${String(crypto.randomInt(10000, 100000))}`;
}

module.exports = {
  generateRandomNumericPassword,
  generateUniqueRankersStudentId
};
