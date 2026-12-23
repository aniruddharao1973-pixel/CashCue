const app = require('../backend/src/app');
const { initDb } = require('../backend/src/db/initDb');

let dbInitPromise = null;

module.exports = async (req, res) => {
  if (!dbInitPromise) {
    dbInitPromise = initDb().catch((err) => {
      dbInitPromise = null;
      throw err;
    });
  }
  await dbInitPromise;
  return app(req, res);
};
