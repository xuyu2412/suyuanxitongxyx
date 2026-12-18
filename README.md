# 琼港链 QG-CHAIN · 自贸港跨境商品溯源与存证系统

基于**自研联盟链**的跨境商品溯源与电子单证存证系统。业务由本组自行理解为「境外供应商 → 国际物流承运 → 自贸港保税仓 → 口岸海关监管」四方协同的跨境链路，设计并实现 4 个许可记账节点组成的联盟链作为底层区块链。

> 技术方案：区块链端 = 自研联盟链（Node.js，非 Hardhat / FISCO BCOS）；后端 = Node.js + Express；前端 = Vue 3 + Vite，纯自写低饱和蓝白红界面（白底、蓝色主色、红色点缀）。全部本地运行，无需上线。

---

## 一、项目架构（按老师要求：backend / blockchain / doc / frontend）

| 目录 | 职责 |
| --- | --- |
| `backend/` | 后端：商品建档、流转事件签名上链、溯源聚合、单证存证与验真、节点巡检 |
| `blockchain/` | 区块链端（即 contracts）：自研联盟链，4 节点、EPoA 背书共识、Merkle 区块头、Ed25519 身份与权限、HTTP Gossip、账本持久化与校验 |
| `frontend/` | 前端：Vue 3，链网总览 / 批次建档 / 流转上链 / 溯源验真 / 账本浏览器 / 单证存证 |
| `doc/` | 报告（即 wendang）：每位组员一份实验报告 + 一份 ai 报告 |
| `scripts/` | 一键启动与全流程联调脚本 |

`doc/` 内文件按老师给的文件树命名（请把「学号+姓名」替换成真实信息）：

```
doc/
  学号1+姓名1 实验报告.docx
  学号1+姓名1 ai报告.docx
  学号2+姓名2 实验报告.docx
  学号2+姓名2 ai报告.docx
  人员分工.md          ← 组长按此内容私发老师 QQ 即可
```

## 二、在 Trae（Trae CN / Trae IDE）中运行

本项目是标准 Node.js + Vue3 工程，**直接在 Trae 里打开项目根目录 `D:\suyuanxitong`，用内置终端执行即可**：

1. Trae → 文件 → 打开文件夹 → 选择项目根目录（能看到 backend、blockchain、doc、frontend 四个文件夹）。
2. 打开 Trae 内置终端（快捷键 `` Ctrl+` ``），确认 Node ≥ 18：`node -v`。
3. 首次运行执行一次：`npm run setup`（安装依赖并生成联盟成员密钥）。
4. 之后每次演示：`npm start`（一键启动 4 个联盟链节点 + 业务后端 + 前端）。
5. 浏览器打开 `http://127.0.0.1:5180`；停止服务在终端按 `Ctrl+C`。

> Trae 的 AI 助手可以直接读取本仓库代码；若想分终端启动，在 Trae 里开三个终端分别执行
> `npm run chain`、`npm run backend`、`npm run frontend`。

需要 Node.js ≥ 18（本项目在 Node 22 下验证）。

```bash
# 1. 安装依赖（根目录 + frontend），并生成联盟成员密钥
npm run setup

# 2. 一键启动：4 个链节点 + 业务后端 + 前端
npm start

# 3. 浏览器打开
http://127.0.0.1:5180
```

服务端口：

| 服务 | 地址 |
| --- | --- |
| 前端 | http://127.0.0.1:5180 |
| 业务后端 | http://127.0.0.1:4000/api |
| 境外供应商节点 | http://127.0.0.1:7101 |
| 国际物流承运节点 | http://127.0.0.1:7102 |
| 自贸港保税仓节点 | http://127.0.0.1:7103 |
| 口岸海关监管节点 | http://127.0.0.1:7104 |

另可分开启动（三个终端）：`npm run chain` / `npm run backend` / `npm run frontend`。

**全流程联调**（会写入演示数据，可用于报告截图）：`npm run check`。

## 三、业务方与环节设计

| 节点 | 业务主体 | 主要职责 | 允许环节 |
| --- | --- | --- | --- |
| Node 1 | 境外供应商 | 原产地备案、出口装箱发运 | `origin_filing` `export_packing` |
| Node 2 | 国际物流承运 | 海运在途、温控记录、到港卸货 | `sea_transport` `in_transit_temp` `arrival_unload` |
| Node 3 | 自贸港保税仓 | 保税入库、仓内查验、分拣理货 | `bonded_inbound` `warehouse_check` `sorting` |
| Node 4 | 口岸海关监管 | 报关审单、查验与通关放行 | `declaration_review` `inspection_release` |

## 四、区块链数据结构与共识

**区块结构**（与 PoW 教学链完全不同）：

```
Block {
  header: { chainId, version, height, prevHash, merkleRoot, txCount, timestamp, proposer, round },
  txs: [ { txId, chainId, type, batchId, productCode, productName, stage, stageLabel,
           actor, org, location, docName, docHash, remark, timestamp, publicKey, signature } ],
  endorsements: [ { signer, publicKey, signature } ],
  hash: sha256(区块头确定性序列化)
}
```

- `merkleRoot`：由区块内全部交易哈希两两归并的二叉 Merkle 根。
- `hash`：区块头 SHA-256；任何篡改都会导致头哈希、Merkle 根或父哈希失配。
- `signature`：业务方 Ed25519 私钥对固定字段顺序的交易原文签名；链端独立验签并校核环节权限。
- `endorsements`：联盟成员对区块头的背书签名。

**共识 EPoA（Endorsement Proof of Authority，背书权威证明）**：

1. 业务事件签发方节点担任本轮提议节点，组装候选区块；
2. 广播 `/consensus/prepare`，其余成员校验候选区块并对区块头签名背书；
3. 收集到 **≥ 3/4** 合法背书后本地提交，再 Gossip `/consensus/commit` 给全网；
4. 节点重启或账本落后时通过最长有效链同步纠偏。

不使用工作量证明，出块权来自许可联盟身份与法定人数背书，符合联盟链特征。

## 五、后端接口（实验报告用）

基址：`http://127.0.0.1:4000/api`

| 接口 | 方法 | 说明 |
| --- | --- | --- |
| `/api/jiankang` | GET | 后端健康检查 |
| `/api/jiedian/zhuangtai` | GET | 4 节点状态巡检与全网一致性 |
| `/api/jiedian/tongbu/:juese` | POST | 触发指定节点账本同步 |
| `/api/jiedian/qukuai` | GET | 获取区块链账本 |
| `/api/shangpin` | GET / POST | 商品档案列表 / 批次建档 |
| `/api/suyuan/shijian` | POST | 流转事件上链 |
| `/api/suyuan/:batchId` | GET | 全链路溯源时间轴 |
| `/api/lian/jiegou` | GET | 链架构自描述 |
| `/api/tongji` | GET | 全网统计 |
| `/api/jiaose` | GET | 角色与环节权限字典 |
| `/api/danzheng/shangchuan` | POST | 单证上传并生成 SHA-256 指纹 |
| `/api/danzheng/heyan` | POST | 单证原件防伪验真 |

## 六、交付与 GitHub（按老师要求）

组长把整个项目（backend / blockchain / doc / frontend）传到自己的仓库，把仓库链接私发老师；人员分工直接发 QQ 即可。组内成员代码与文档可以相同，组与组之间不能相同——本系统为自研联盟链与自写蓝白红界面，与教学项目不同。

```bash
git add .
git commit -m "琼港链：自研联盟链跨境溯源与存证系统"
git push origin main
```

`blockchain/keys/`、`blockchain/data/`、`backend/data/`、`backend/uploads/` 已在 `.gitignore` 中排除（运行时自动生成，不需要上传）。
