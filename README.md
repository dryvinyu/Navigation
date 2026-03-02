# Hao Digital 内部导航

一个基于 Next.js + Supabase 的公司内部导航单页：
- 所有人可访问并浏览链接
- 仅管理员可在右下角添加链接
- 使用两张业务表：`user_roles`、`links`

## 1) 环境变量

复制 `.env.example` 为 `.env.local` 并填写：

```bash
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
```

## 2) 初始化 Supabase 数据库

在 Supabase SQL Editor 执行 `supabase/schema.sql`。

如需设置管理员，请执行 `schema.sql` 里注释提供的任一方式：
- 按邮箱授予管理员（推荐）
- 按真实 `auth.users.id` 授予管理员

## 3) 本地运行

```bash
npm install
npm run dev
```

打开 http://localhost:3000

## 4) 管理员添加链接

- 页头支持邮箱 OTP 登录（Supabase Auth）
- 登录后若 `user_roles` 中是 `admin`，右下角会出现 `+` 按钮
- 点击后可新增：名称、链接、简介、分类
