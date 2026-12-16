require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
const db = require('./database/db');
const logger = require('./utils/logger');

const app = express();
const PORT = process.env.PORT || 3000;

if (process.env.NODE_ENV === 'production') {
  for (const name of ['JWT_SECRET', 'JWT_REFRESH_SECRET']) {
    if (!process.env[name] || process.env[name].length < 32) {
      throw new Error(`${name} must be configured with at least 32 characters in production`);
    }
  }
}

app.disable('x-powered-by');
// 部署在 Vercel / Railway 等反向代理之后，信任一层代理以便限流按真实客户端 IP 生效
app.set('trust proxy', 1);

// 安全响应头。页面使用内联脚本、Tailwind CDN 与外部头像，故关闭默认 CSP 以免拦截它们
app.use(helmet({ contentSecurityPolicy: false }));

app.use(cors({ origin: process.env.CORS_ORIGIN || true }));
app.use(express.json({ limit: '32kb' }));
app.use(express.static(__dirname));

app.get('/api/health', (req, res) => {
  res.json({ success: true, status: 'ok' });
});

// 全局限流：同一 IP 每 15 分钟最多 600 次 API 请求
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message: '请求过于频繁，请稍后再试' }
});
app.use('/api', apiLimiter);

// 认证接口更严格：同一 IP 每 15 分钟最多 30 次登录 / 注册 / 刷新，防止暴力破解
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message: '操作过于频繁，请稍后再试' }
});
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api/auth/refresh', authLimiter);

const authRoutes = require('./routes/auth');
const competitionRoutes = require('./routes/competition');
const mealRoutes = require('./routes/meal');
const hobbyRoutes = require('./routes/hobby');
const userRoutes = require('./routes/user');

app.use('/api/auth', authRoutes);
app.use('/api/competition', competitionRoutes);
app.use('/api/meal', mealRoutes);
app.use('/api/hobby', hobbyRoutes);
app.use('/api/user', userRoutes);

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.use((err, req, res, next) => {
  logger.error('服务器错误', { error: err.message, stack: err.stack });
  const status = err.statusCode || 500;
  res.status(status).json({
    success: false,
    message: process.env.NODE_ENV === 'production' && status >= 500 ? '服务器内部错误' : err.message
  });
});

if (require.main === module) {
  try {
    db.init();
    app.listen(PORT, '0.0.0.0', () => {
      logger.info(`服务器运行在 http://0.0.0.0:${PORT}`);
    });
  } catch (err) {
    logger.error('数据库初始化失败:', err);
    process.exit(1);
  }
}

module.exports = app;
