# Campus Mate 部署说明

本文档说明如何本地运行，以及如何选择适合 SQLite 持久化需求的托管平台。Vercel 的函数文件系统是临时的，不可直接用于持久化 SQLite 数据。

## 1. 本地准备

确认项目可以本地启动：

```bash
npm install
cp .env.example .env
npm start
```

浏览器访问：

```text
http://localhost:3000
```

## 2. 必要环境变量

Railway 中至少需要配置：

```env
NODE_ENV=production
JWT_SECRET=替换为强随机字符串
JWT_REFRESH_SECRET=替换为另一个强随机字符串
```

建议使用长随机字符串，不要使用 README 或 `.env.example` 中的示例值。

## 3. SQLite 持久化

项目本地默认会在根目录生成：

```text
campus_mate.db
campus_mate.db-shm
campus_mate.db-wal
```

这些文件已经通过 `.gitignore` 忽略，不应该提交到 GitHub。

在 Railway 上，如果希望数据在重启后保留，需要配置 Volume，并让应用读取 `RAILWAY_VOLUME_DIR`。项目的 `database/db.js` 已支持该变量：

```js
const RAILWAY_VOLUME_DIR = process.env.RAILWAY_VOLUME_DIR;
```

配置后，数据库会写入 Volume 目录。使用 Railway 部署时，还应将服务启动命令设为 `node server.js`，确保启动时完成 SQLite 初始化。

生产环境必须设置至少 32 个字符的随机 `JWT_SECRET` 与 `JWT_REFRESH_SECRET`。服务启动时会检查这两项；未设置或长度不足时将拒绝启动。

## 4. Vercel 部署（在线演示）

仓库已包含 Vercel Serverless 入口 `api/index.js` 与 `vercel.json` 重写规则：

- 函数冷启动时会调用 `db.init()`；`database/db.js` 检测到 `VERCEL` 环境变量后会把 SQLite 放到 `/tmp/campus_mate.db`，并写入演示数据。
- 因此在线演示可以完成浏览、登录演示账号、发布、收藏等完整流程。
- 但 Vercel 的函数文件系统是临时的：实例回收或扩缩容后数据会重置，**不要在该环境存放需要长期保留的真实用户数据**。
- 必须在 Vercel 项目的 Environment Variables 中配置 `JWT_SECRET` 与 `JWT_REFRESH_SECRET`（各至少 32 个字符）；否则生产模式下服务会在启动时抛错，接口返回 500。

## 5. Vercel 部署步骤

1. 在 Vercel 导入 GitHub 仓库 `campus-mate`（Framework Preset 选 Other，无需构建命令）。
2. 在 Project Settings → Environment Variables 添加 `JWT_SECRET`、`JWT_REFRESH_SECRET`（各至少 32 位随机字符串）。
3. 重新部署（Redeploy）。
4. 访问 `https://<project>.vercel.app/api/health`，应返回 `{"success":true,"status":"ok"}`。

需要持久化数据时，请按第 6 节使用 Railway + Volume，或先将数据库迁移到托管 PostgreSQL。

## 6. Railway 完整服务部署

1. 将代码推送到 GitHub。
2. 打开 https://railway.app。
3. 点击 **New Project**。
4. 选择 **Deploy from GitHub repo**。
5. 选择 `campus-mate` 仓库。
6. 添加环境变量：
   - `NODE_ENV=production`
   - `JWT_SECRET`
   - `JWT_REFRESH_SECRET`
7. 如需持久化 SQLite，创建 Volume 并设置 `RAILWAY_VOLUME_DIR`。
8. 等待部署完成。
9. 打开 Railway 分配的域名访问项目。

## 7. 发布前检查清单

- [ ] `.env` 没有被 Git 跟踪
- [ ] `campus_mate.db` 没有被 Git 跟踪
- [ ] `logs/` 没有被 Git 跟踪
- [ ] README 中有运行步骤和截图
- [ ] Railway 环境变量已配置
- [ ] 线上访问地址已补充到 GitHub About 或 README

## 8. 常见问题

### 登录后提示 token 无效

检查 Railway 是否配置了 `JWT_SECRET` 和 `JWT_REFRESH_SECRET`。如果不同路由使用的 secret 不一致，登录态会失效。

### 重启后数据消失

检查是否配置 Railway Volume，以及 `RAILWAY_VOLUME_DIR` 是否指向持久化目录。

### 页面能打开但接口失败

检查 Railway 日志，确认服务是否成功启动，数据库是否成功初始化。
