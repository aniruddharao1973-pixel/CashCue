const { query } = require('../config/db');

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesKeyword(haystack, keyword) {
  const escaped = escapeRegExp(keyword);
  const regex = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i');
  return regex.test(haystack);
}

async function detectCategory(userId, { counterparty = '', description = '', rawNotification = '', type = 'debit' }) {
  const { rows: categories } = await query(
    'SELECT id, name, keywords, is_default FROM categories WHERE user_id = $1 ORDER BY is_default ASC, id ASC',
    [userId]
  );

  if (categories.length === 0) return null;

  const haystack = `${counterparty} ${description} ${rawNotification}`.toLowerCase();

  for (const cat of categories) {
    if (cat.name.toLowerCase() === 'others') continue;
    const keywords = Array.isArray(cat.keywords) ? cat.keywords : [];
    for (const kw of keywords) {
      const normalizedKw = String(kw || '').trim().toLowerCase();
      if (normalizedKw && matchesKeyword(haystack, normalizedKw)) {
        return cat.id;
      }
    }
  }

  if (type === 'credit' || /\b(upi|imps|neft|rtgs|transfer)\b/i.test(haystack)) {
    const transferCat = categories.find((c) => c.name.toLowerCase() === 'money transfers');
    if (transferCat) return transferCat.id;
  }

  const othersCat = categories.find((c) => c.name.toLowerCase() === 'others');
  return othersCat ? othersCat.id : categories[0].id;
}

module.exports = { detectCategory };
