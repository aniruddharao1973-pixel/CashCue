const { DEFAULT_CATEGORIES } = require('../db/defaultCategories');

async function seedDefaultCategoriesForUser(clientOrPool, userId) {
  for (const cat of DEFAULT_CATEGORIES) {
    await clientOrPool.query(
      `INSERT INTO categories (user_id, name, icon, color, is_default, keywords)
       VALUES ($1, $2, $3, $4, TRUE, $5)
       ON CONFLICT (user_id, name) DO NOTHING`,
      [userId, cat.name, cat.icon, cat.color, cat.keywords]
    );
  }
}

module.exports = { seedDefaultCategoriesForUser };
