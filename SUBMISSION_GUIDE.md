# UrbanHeat Lab 参赛提交教程

## 先确认是否还能提交

赛事页面公布的截止时间为 **2026 年 12 月 26 日 00:00 PST**，即 **北京时间 2026 年 12 月 26 日 16:00**。以登录后赛事页面的实际状态为准。公开规则要求参赛者是在读学生，队伍最多四人，项目须在赛事期间开发。AI 工具可使用，须适当披露。未成年参赛者按适用规则取得监护人许可。 [赛事总览](https://computational-science.devpost.com/) · [官方规则](https://computational-science.devpost.com/rules)

赛事总览要求提交源代码链接，并列出短视频、截图或可运行演示作为展示方式。登录后的专属表单未核验。若表单将某个字段标为必填，按当前提示补齐。 [赛事要求](https://computational-science.devpost.com/#requirements) · [Devpost 提交流程](https://help.devpost.com/article/126-know-your-submission-steps)

## 运行和准备文件

1. 解压 UrbanHeat-Lab.zip，进入 UrbanHeat-Lab，双击 index.html。用 Chrome 打开即可，无需联网或安装依赖。
2. 建议演示顺序为 **Simulator → Combined → Side by side → 点击城市中心 → Analysis → Planning**。演示规划热点前点 **Restore baseline**，因为综合情景在这次模拟中没有超过 48 °C 的栅格。
3. 先预览 screenshots 里的 PNG。优先用 **02-scenario-comparison.png** 做封面；其余图展示基准、统计、规划和中文移动端。

## 上传到 GitHub

最直接的方法是创建代码仓库后用 Git 推送。需先登录 GitHub，按你愿意公开的范围选择可见性，并确保评委能够访问。第一次推送到空仓库时，创建页面先不要预生成 README、许可证或 .gitignore。

在解压后的 UrbanHeat-Lab 目录打开 PowerShell，替换 YOUR_USERNAME 后运行。

~~~powershell
git init -b main
git add .
git commit -m "Add UrbanHeat Lab competition project"
git remote add origin https://github.com/YOUR_USERNAME/urbanheat-lab.git
git push -u origin main
~~~

若 Git 提示身份未配置，在当前仓库使用 git config user.name 和 git config user.email 设置你认可的提交身份，再执行 commit。也可以在 GitHub 仓库选 **Add file → Upload files**，上传解压后 UrbanHeat-Lab 目录内的项目文件及子目录，确认 **index.html 和 README.md 都在仓库顶层**。GitHub 页面应能直接看到源码结构。 [GitHub 官方上传指南](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github)

若愿意公开在线演示，在仓库打开 **Settings → Pages**，选择 **Deploy from a branch → main → /(root) → Save**。部署后复制 Pages 页面显示的链接。用退出登录的窗口打开仓库和演示，确认评委可以访问。Pages 未部署时，先根据现场表单用现成的源码链接和截图完成其他字段。 [GitHub Pages 官方发布指南](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Devpost 字段填写

| 字段 | 填写内容 |
| --- | --- |
| Team / Members | 填自己的真实身份，核对实际队友并邀请需要加入的人 |
| Project name | **UrbanHeat Lab**。完整英文副标题已经写在参赛文案里 |
| Tagline | **Explore urban surface heat, compare cooling scenarios, and test where equal-area greening has the greatest modeled effect.** |
| Thumbnail / Project gallery | 封面优先用 02-scenario-comparison.png，图库补充其余实际运行截图 |
| Project story | 复制 PROJECT_DESCRIPTION.md 中从 **Inspiration** 到 **AI disclosure** 的全部小节。保留合成数据、适用限制和 AI 披露 |
| Built with | HTML5, CSS, JavaScript, Canvas API, Node.js。若表单支持技术方法标签，可加 GIS、Spatial Analysis、Numerical Modeling |
| Source code / Repository | 已发布且评委可访问的 GitHub 仓库地址 |
| Try it out / Live demo | 粘贴已验证的 GitHub Pages 地址。若允许多个链接，也附上仓库链接 |
| Track / Category | 若表单出现且可选，优先选择 **Engineering Simulations**。若表单只有其他选项，按实际名称选择与模拟最匹配的一项 |
| Demo video | 仅在你准备了视频或表单要求时填写。可录制约一分钟英文屏幕演示，展示地图对照、单元查询、分析与规划，说明 Synthetic Data 和 AI 辅助开发后上传。当前交付包含五张运行截图 |
| File upload | 若表单要求上传附件且接受 ZIP，可上传 UrbanHeat-Lab.zip |
| Additional info / AI use | 可填 **OpenAI Codex generated and revised the implementation, tests, and documentation from the project brief. The app uses deterministic synthetic data and a numerical surface-energy model with no runtime AI calls.** 另附仓库中的 AI_DISCLOSURE.md |
| Terms / Eligibility | 自行核对学生资格、团队成员、开发期和 AI 披露后勾选 |

## 你需要亲自完成的动作

1. 登录 Devpost，确认赛事仍可提交并完成报名和真实身份信息。
2. 阅读项目与 AI 披露，按实际情况补充你和团队的贡献情况。
3. 创建 GitHub 仓库并上传。如要提供在线地址，开启 Pages 并核验链接。
4. 打开赛事 **Start project** 或 **My projects**，填文案、截图、地址与实际表单要求。若表单强制视频，亲自录制和上传后粘贴地址。
5. 点击最终 **Submit**，返回 **My projects** 确认项目状态为 **Submitted**。 [Devpost 提交确认文档](https://help.devpost.com/article/122-how-to-enter-a-submission)
