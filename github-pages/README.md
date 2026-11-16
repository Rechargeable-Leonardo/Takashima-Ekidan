# 略筮法

这是可直接部署到 GitHub Pages 的静态版本。网页标题为“略筮法”，完整保留逐步模拟、一键成卦、卦录、资料库及简繁体切换。页面内已包含样式、脚本和资料，不需要安装依赖或运行构建。

## 推荐部署方式：GitHub Actions

1. 在 GitHub 新建一个仓库，例如 `lueshi-fa`，默认分支使用 `main`。GitHub Free 账号可使用公开仓库。
2. 解压部署包，将解压目录**内部的内容**上传至仓库根目录，保留 `.github` 和 `docs` 的目录结构。不要直接上传 ZIP，也不要多套一层“略筮法-GitHub-Pages”文件夹。
3. 进入仓库 **Settings → Pages**，在 **Build and deployment → Source** 选择 **GitHub Actions**。
4. 进入 **Actions → Deploy to GitHub Pages → Run workflow**，选择 `main` 并运行。若首次上传时的部署已经成功，可跳过此步。
5. 等工作流成功后，在 **Settings → Pages** 或该次 Actions 运行的部署结果中打开网站地址。

普通项目仓库的网址通常为 `https://你的用户名.github.io/仓库名/`。网页不使用以 `/` 开头的资源路径，可以部署在仓库子路径下。

之后只需更新 `docs/index.html` 并提交到 `main`，工作流就会自动重新部署。工作流使用 GitHub 自动提供的令牌，不需要添加个人访问令牌或 Secrets。如果仓库默认分支不是 `main`，请同步修改 `.github/workflows/pages.yml` 中的 `branches`。

## 也可直接从分支发布

如果希望使用分支发布，在 **Settings → Pages → Source** 选择 **Deploy from a branch**，再选择 **main / docs** 并保存。本目录已包含 `docs/.nojekyll`，可按普通静态网页发布。

选择这种方式后，可删除 `.github/workflows/pages.yml`；以后更新 `docs/index.html` 并提交即可。两种发布方式选一种使用。

## 目录结构

```text
仓库根目录/
├── .github/
│   └── workflows/
│       └── pages.yml       自动部署配置
├── docs/
│   ├── index.html          完整网页
│   └── .nojekyll           静态发布标记
└── README.md              本说明
```

## 数据与使用

- 卦录包含四个折叠栏目：卦辞、北宋易学家邵雍解、焦氏易林、高岛占断与占例。
- 中文优先使用系统微软雅黑；卦录字号统一为16px。
- 占题、卦录、主题与简繁体选择保存在访客自己的浏览器内。
- 本地 HTML 与线上网站的浏览器存储相互独立，旧卦录不会自动迁移；可以先下载卦录保存。
- 当前包已完成本地构建、成卦流程与资料匹配检查；尚未上传到 GitHub，也未执行线上部署。

GitHub 官方说明：[设置发布来源](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)、[使用自定义工作流](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)。
