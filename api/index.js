const app = require('../server');
const db = require('../database/db');

// Vercel Functions 只在模块首次加载时执行这里：冷启动时初始化 SQLite（写入 /tmp，实例回收后重置）
db.init();

module.exports = app;
