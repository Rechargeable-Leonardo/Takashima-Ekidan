# 略筮法 · 部署分支

`pages` 分支保存 GitHub Pages 与 Vercel 共用的静态网页及部署配置。项目源码、资料提取脚本和测试保留在 [`main` 分支](https://github.com/Rechargeable-Leonardo/Takashima-Ekidan/tree/main)。

当前仅准备文件，尚未发布网站。没有自动发布工作流，Vercel 的 Git 自动部署已关闭。

## 文件

```text
pages 分支/
├── docs/
│   ├── index.html     完整网页，包含脚本、样式和资料
│   └── .nojekyll      GitHub Pages 静态发布标记
├── vercel.json       Vercel 配置，输出目录为 docs
└── README.md
```

## GitHub Pages

网页位于 `docs/`，已准备 `.nojekyll`。以后确认发布时，发布来源应选 **Deploy from a branch → pages → /docs**。

目前不修改仓库 Pages 设置，也不添加或触发自动部署工作流。提交此分支只用于保存部署文件。

## Vercel

`vercel.json` 配置为普通静态网站（框架为 Other），不安装依赖、不运行构建，发布输出目录为 `docs`。`git.deploymentEnabled` 设置为 `false`，避免 Git 提交自动生成部署。

以后确认发布时，应使用此 `pages` 分支，项目根目录选仓库根目录。需要自动部署时，再明确启用 Git 部署；当前不创建、关联或部署 Vercel 项目。

## 更新网页

在 `main` 分支修改源码并运行 `node build.mjs`，将生成的 `dist/index.html` 更新到本分支的 `docs/index.html`。网页不依赖仓库根路径，可用于 GitHub Pages 的项目子路径。

本次网页来自 `main` 的提交 `3dbf14ea1085bfa14ad3a25d27257d41088079f7`。

官方参考：[GitHub Pages 发布来源](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)、[Vercel 静态配置](https://vercel.com/docs/project-configuration/vercel-json)、[Vercel Git 自动部署开关](https://vercel.com/docs/project-configuration/git-configuration#turning-off-all-automatic-deployments)。
