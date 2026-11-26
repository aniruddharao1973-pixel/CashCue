const { query } = require('../config/db');

function serializeCategory(r) {
  return {
    id: r.id,
    name: r.name,
    icon: r.icon,
    color: r.color,
    isDefault: Boolean(r.is_default),
    keywords: Array.isArray(r.keywords) ? r.keywords : [],
    transactionCount: Number(r.transaction_count || 0),
    totalAmount: Number(r.total_amount || 0),
    createdAt: r.created_at,
  };
}

async function listCategories(req, res, next) {
  try {
    const { rows } = await query(
      `SELECT c.*,
              COUNT(t.id)::int AS transaction_count,
              COALESCE(SUM(t.amount), 0) AS total_amount
       FROM categories c
       LEFT JOIN transactions t ON t.category_id = c.id AND t.user_id = c.user_id
       WHERE c.user_id = $1
       GROUP BY c.id
       ORDER BY c.is_default DESC, c.id ASC`,
      [req.user.id]
    );
    return res.json({ categories: rows.map(serializeCategory) });
  } catch (err) {
    return next(err);
  }
}

async function createCategory(req, res, next) {
  try {
    const name = String(req.body.name || '').trim();
    const icon = String(req.body.icon || 'tag').trim();
    const color = String(req.body.color || '#6366f1').trim();
    const keywordsRaw = req.body.keywords;
    const keywords = Array.isArray(keywordsRaw)
      ? keywordsRaw.map((k) => String(k).trim().toLowerCase()).filter(Boolean)
      : String(keywordsRaw || '')
          .split(',')
          .map((k) => k.trim().toLowerCase())
          .filter(Boolean);

    if (!name) {
      return res.status(400).json({ error: 'Category name is required' });
    }

    const { rows } = await query(
      `INSERT INTO categories (user_id, name, icon, color, is_default, keywords)
       VALUES ($1, $2, $3, $4, FALSE, $5)
       RETURNING *`,
      [req.user.id, name, icon, color, keywords]
    );

    return res.status(201).json({ category: serializeCategory(rows[0]) });
  } catch (err) {
    return next(err);
  }
}

async function updateCategory(req, res, next) {
  try {
    const userId = req.user.id;
    const catId = req.params.id;
    const existingRes = await query(
      'SELECT * FROM categories WHERE id = $1 AND user_id = $2',
      [catId, userId]
    );
    if (existingRes.rows.length === 0) {
      return res.status(404).json({ error: 'Category not found' });
    }
    const existing = existingRes.rows[0];

    const name =
      req.body.name !== undefined && !existing.is_default
        ? String(req.body.name).trim()
        : existing.name;
    const icon = req.body.icon !== undefined ? String(req.body.icon).trim() : existing.icon;
    const color = req.body.color !== undefined ? String(req.body.color).trim() : existing.color;
    let keywords = existing.keywords;
    if (req.body.keywords !== undefined) {
      keywords = Array.isArray(req.body.keywords)
        ? req.body.keywords.map((k) => String(k).trim().toLowerCase()).filter(Boolean)
        : String(req.body.keywords || '')
            .split(',')
            .map((k) => k.trim().toLowerCase())
            .filter(Boolean);
    }

    if (!name) {
      return res.status(400).json({ error: 'Category name cannot be empty' });
    }

    const { rows } = await query(
      `UPDATE categories
       SET name = $1, icon = $2, color = $3, keywords = $4
       WHERE id = $5 AND user_id = $6
       RETURNING *`,
      [name, icon, color, keywords, catId, userId]
    );

    return res.json({ category: serializeCategory(rows[0]) });
  } catch (err) {
    return next(err);
  }
}

async function deleteCategory(req, res, next) {
  try {
    const userId = req.user.id;
    const catId = req.params.id;
    const existingRes = await query(
      'SELECT * FROM categories WHERE id = $1 AND user_id = $2',
      [catId, userId]
    );
    if (existingRes.rows.length === 0) {
      return res.status(404).json({ error: 'Category not found' });
    }
    if (existingRes.rows[0].is_default) {
      return res.status(400).json({ error: 'Default categories cannot be deleted' });
    }

    await query('DELETE FROM categories WHERE id = $1 AND user_id = $2', [catId, userId]);
    return res.json({ message: 'Category deleted successfully' });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
};
