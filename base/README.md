# 原始资料（按需放置）

此目录用于存放从原应用中取得的数据库及配套原生库。原始应用素材不纳入 Git；日常使用、构建及测试使用项目中已提取的 `db-references.json`，无需原应用。

仅当需要重新提取资料时，将自己的原始文件放到以下相对位置：

```text
base/
├── assets/
│   └── internal/
│       ├── ZHOUYI4.db
│       └── ZHOUYITW4.db
└── lib/
    └── arm64-v8a/
        └── libqzy.so
```

随后按项目 README 的资料提取说明运行 `import-db-references.py`。原始文件保持只读使用，不必上传 GitHub。
