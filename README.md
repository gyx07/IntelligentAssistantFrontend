# IntelligentAssistant Frontend

知序助手的独立前端项目，连接 IntelligentAssistant FastAPI 后端。

## 技术栈

- React 19 + TypeScript
- Vite 5
- Tailwind CSS 4
- Radix Themes
- TanStack Query
- React Router
- Phosphor Icons

## 本地运行

先启动后端：

```powershell
cd E:\code\IntelligentAssistant
conda activate langchain_env
uvicorn main:app --reload
```

再启动前端：

```powershell
cd E:\code\IntelligentAssistant-frontend
npm install
Copy-Item .env.example .env
npm run dev
```

访问 <http://127.0.0.1:5173>。

本地开发默认由 Vite 将 `/api` 代理到 `http://127.0.0.1:8000`。独立部署时，可以把 `VITE_API_BASE_URL` 设置为后端公开地址，同时将前端域名加入后端的 `CORS_ORIGINS`。

## 页面与权限

- `/login`、`/register`：登录和注册
- `/chat`：RAG 多轮问答、引用来源和会话管理
- `/knowledge`：管理员知识库、上传、入库、删除和检索测试
- `/admin/users`：管理员用户状态管理
- `/settings/profile`：个人主资料、扩展资料和头像
- `/settings/security`：修改密码和退出全部登录

普通用户不能进入知识库和用户管理页面。访问令牌失效后，API 客户端会使用刷新令牌自动续期；刷新失败则返回登录页。

## 质量检查

```powershell
npm run lint
npm run build
```
