MONO / 交易手记  ·  独立个人版 1.0
======================================

首次打开
--------
请先完整解压 ZIP。无需 ChatGPT、付费服务器、邮箱服务或安装前端依赖。
独立版从空白日志开始；原站不会被修改，原站上的数据也不会自动转入。

Mac（推荐）：已有 Python 3.8 或以上版本时，双击 Start-Mac.command。
程序仅在本机 127.0.0.1 启动静态网页，并打开 http://127.0.0.1:8765/ 。
浏览器没有自动打开时，手动输入上面的地址。使用期间保留终端窗口；
退出登录后在终端按 Ctrl+C 停止。下次仍用同一方式、同一浏览器打开。

如果 macOS 不允许双击脚本，不必关闭系统保护。可以先查看 start.py，
在终端输入 python3 加一个空格，把 start.py 拖到终端，然后按回车。
Windows 安装了 Python 3 时，在解压目录中打开终端运行 py -3 start.py。
没有 Python：可在新版桌面浏览器试开 dist/index.html，或把 dist 托管到 HTTPS。
直接打开 file:// 时部分浏览器不允许访问本机数据库或加密功能，文件移动后可能
无法找到记录。建议正式记录使用固定的本机地址或固定的 HTTPS 网址。
先记一笔测试记录，导出备份，退出后重新登录并检查能否读到数据。

注册和使用
----------
1. 选择「注册」，填邮箱和独立密码（至少 8 个字符，建议使用密码管理器生成长密码）。
   邮箱忽略大小写，只作本机标识。不验证邮箱归属、不会发邮件、不能找回或重设密码。
   刷新页面后需要再次登录。不要使用交易所或邮箱本身的密码。
2. 同一个本机登录可建立多个交易账号，分别记录和统计，例如「Binance 主号」、
   「模拟盘」。账号只是日志分类，不连接交易所，不要在日志中保存密钥或助记词。
   点击「切换交易账号」创建、切换、改名或备注。另一个本机登录拥有独立日志。
3. 点击「记录一笔交易」填写已平仓交易。毛盈亏用 USD，亏损填负数，手续费另填。
   净盈亏 = 毛盈亏 − 手续费。开仓、平仓时间同时填写或同时留空；持仓时长自动计算，
   支持跨日。时间以浏览器本地时区输入，CSV 的时间戳是 UTC。
4. 可选择、拖入或在截图区域粘贴 K 线图，每笔最多 4 张，单张上限 5 MB，
   支持 PNG、JPG 和 WebP。保存交易后才写入。打开该笔交易可放大回看。
5. 在「策略与风格探索」维护规则和手动回测结果。交易里选择策略后，实际表现
   按策略跨交易账号统计，与回测结果分开。不是自动行情回放或交易系统。
6. 顶部切换中文或英文。点「备份与恢复」（小屏幕为数据库图标）可退出并锁定。
   离开共用电脑前请退出所有标签页。

备份、换机和恢复
----------------
• 本机账号和交易内容存在当前浏览器的 IndexedDB，不在程序目录或 ZIP 中。
  更换浏览器、浏览器用户、域名、协议、端口或设备，均可能看到一份空白日志。
  无痕窗口关闭、清理网站数据、重装或空间不足都可能导致数据丢失。
• 每次重要复盘后点「备份与恢复」→「导出加密备份」，确认 .mono 已下载。
  同一登录下所有交易账号、备注、交易、截图、策略及回测均包含在内，并非仅当前账号。
  多个登录请分别备份。建议保留多个日期的副本在另一设备，密码与备份分开保管。
  不要把 .mono、截图或 CSV 放到公开的网站目录或源码仓库。
• 换机：在新设备打开独立版，先注册本机账号（可用新密码）。点「从备份恢复」，
  选择 .mono，输入导出时的原登录密码，验证后核对数量，再确认覆盖。
  登录邮箱和当前密码不变。恢复只替换当前登录内的全部数据，不合并；先备份当前数据。
  不支持导入旧站数据库、任意 JSON、CSV 或此软件 ZIP。密码遗失无法解密备份。
• CSV 只用于表格分析，是未加密的交易明细，不含图片本体，不能用于恢复。
• 空间有限，截图建议适当裁剪；备份或恢复大文件需要足够内存和磁盘空间。
  避免在两个标签页同时编辑。若提示其他页面已修改，刷新后重新登录。

可选：使用固定的独立网址
------------------------
只需把 dist 文件夹里的全部文件放到可信的 HTTPS 静态站点根目录，保留相对路径。
例如使用 GitHub Pages，可以将 dist 内的文件放到专用仓库发布目录，令 index.html
位于该目录顶层。无需上传 source、启动器、日志或备份。请使用单独的可信站点来源，
避免与不受信任的脚本共享域名。网页本身可能是公开的，登录不限制下载网页代码。
每台设备仍各自保存数据，不会因同一邮箱而同步。访问新地址前请先在旧地址备份。
若要公网统一注册、邮箱验证、找回密码、多端同步，需要另设认证服务及后端存储。

程序结构
--------
dist/                 可直接运行的成品，含 index.html、style.css、personal.css、
                      script.js、图标和开源许可。运行时不依赖 CDN。
source/src/app/       交易日志、图表、账号切换、截图、策略与回测界面
source/src/main.tsx   登录注册界面与页面切换
source/src/personal.tsx 备份、恢复预览、CSV 导出和退出
source/src/lib/       本地操作、数据校验、翻译、IndexedDB 与加密
source/build.cjs      可选：需要改代码时，在 source 中使用 Node.js 22+，
                      执行 npm install，再执行 npm run build，更新 dist/script.js。
                      样式直接编辑 dist 中两个 CSS；日常使用不需要构建。
start.py              可选本机静态文件启动器，不处理密码或交易数据。

本机账号以规范化邮箱的 SHA-256 摘要索引。密码经 PBKDF2-SHA256（600000 次、
随机盐）派生 AES-256-GCM 密钥；日志和图片分别使用随机 IV 加密。
备份使用导出时的密钥；导入校验后按目标账号重新加密并通过单个事务写入。
本机加密不防范已解锁的设备、恶意扩展或被篡改的网页。只使用可信版本。

Quick start (English)
---------------------
Extract the ZIP. With Python 3.8+ run python3 start.py (Windows: py -3 start.py).
Keep the terminal open. Use http://127.0.0.1:8765/ in the same browser each time.
Choose EN, register a local profile, then log trades. Email is an identifier only.
No verification, cloud sync or password recovery. Never reuse a brokerage password.
Use Backup & restore to download an encrypted .mono file regularly. On another device,
register first, open Restore backup and enter the original export password. Review counts
before replacing the current profile. CSV is plaintext and cannot restore images.
For static HTTPS hosting, upload only the contents of dist. Never publish your backups.
