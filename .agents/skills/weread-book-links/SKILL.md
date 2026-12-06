---
name: weread-book-links
description: 为本站书页查找并核验微信读书的具体版本和阅读链接。用于新增书目、补全链接或排查同名书误链。
---

先在 `publish/library.yaml` 找已有条目。动画和同名小说共用作品页时，给原条目补上 `book` 分类，把阅读链接放进原页面的小说部分。

用书名查询微信读书网页端的公开搜索。以下命令列出候选的书名、作者、版本 ID 和阅读地址：

```sh
curl -fsSG 'https://weread.qq.com/web/search/global' --data-urlencode 'keyword=存在主义心理治疗' |
  jq -r '.books[]?.bookInfo | select(.readerLink) | [.title,.author,.bookId,.readerLink] | @tsv'
```

遇到多种译本或同名书，优先匹配作者[公开书单](https://weread.qq.com/misc/booklist/939232961_8d706TDMz)里的版本。可在书单页面的内嵌数据 `bookEntities` 中核对书名和数字 ID。搜索结果不明确时，尝试完整副标题或作者名。例如《十字路口》可搜「十字路口 In their cases」，核对新海诚与桐山成人。

打开候选的 `readerLink`，核对页面标题里的书名和作者。搜索接口不可用时，可搜索 `site:weread.qq.com 书名 作者`，在官方书页核对版本并取得阅读链接。若仍有多个合理候选且现有信息无法区分，保留候选供用户选定。

把已核实的 `https://weread.qq.com/web/reader/…` 链接放入 `pages/<slug>.html`。新增条目登记到书目索引后，运行 `pnpm build`，检查「全部 → 书」能打开独立页面，再从该页进入对应的微信读书版本。
