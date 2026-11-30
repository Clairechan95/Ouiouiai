# 法语听记

法语听记是一套面向中文学习者的法语学习平台，提供智能查词、生词管理、变位练习、创意听写、错题复习和真实素材听力训练。平台同时设有教师端，用于班级管理、学习过程记录和学习档案导出。

## 技术结构

- 前端：React、TypeScript、Vite
- 用户与学习数据：Supabase
- 国内主站：腾讯云服务器与 Nginx
- 备用站：Cloudflare Pages
- 智能解析与语音服务：通过服务端接口调用，密钥不写入前端源码

## 本地运行

环境要求：Node.js 20 或更高版本。

```bash
npm install
npm run dev
```

## 构建与测试

```bash
npm run build
npm run test:security
```

生产环境所需的服务密钥应配置在服务器或 Cloudflare 环境变量中，不得写入源码、浏览器变量或公开仓库。
