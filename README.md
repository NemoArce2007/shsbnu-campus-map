<p align="center">
  <img src="public/school-lockup.png" alt="北京师范大学第二附属中学校方标准标志" width="440" />
</p>
<h1 align="center">北师大二附中高中本部 3D 校园地图</h1>
<p align="center"><a href="https://shsbnu.yu3jia.top/">打开校园地图</a></p>

用 Blender 制作建筑和园林模型，通过 Three.js / WebGL 实时展示。地图使用 React、TypeScript 和 Vite，覆盖北京市西城区新街口外大街 12 号高中本部。

## 本地运行

使用 Node.js 22.12 或更新的兼容版本。

```sh
npm ci
npm run dev
```

`npm run build` 执行 TypeScript 检查并生成 `dist/`，`npm run preview` 可本地预览生产构建。

## 在 Blender 中编辑

日常运行和部署直接读取仓库中的 [campus.glb](src/models/campus.glb)，无需安装 Blender。修改模型时使用 Blender 4.5 LTS，脚本会查找本机安装目录或命令行中的 `blender`，也可以把环境变量 `BLENDER` 指向可执行文件。

1. 运行 `npm run model`。脚本从地图提取建筑轮廓、门窗和高程，在 Blender 中生成几何体与贴图，保存 `.blender-build/shsbnu-campus.blend` 并更新网页模型。**手工编辑前请把工程另存到构建目录以外**，再次运行此命令会重新生成文件。
2. 打开另存的工程。北向是 +Y，单位为米。展开 `Campus · GLB`，按中文地名找到楼体、门窗和屋顶。保留对象上的 `campus`、`layer`、`pick` 和已有的 `outline` 自定义属性。新建部件时可复制同地点、同层级的对象，轮廓属性只留一份。
3. 运行 `npm run model -- --from "我的校园.blend"`，把编辑后的建筑导回网页。脚本会先压缩、解码并核对点位与轮廓，通过后再替换 `src/models/campus.glb`。也可以单独运行 `npm run model:check`。
4. 用 `npm run dev` 查看效果。提交改动时附上模型及对应的源文件或生成脚本，说明哪些尺寸有照片或测量依据。

工程里的 `Site · Three.js` 用于对位和离线渲染，包含道路、场地、植被、水系和运动设施。网页仍由 Three.js 绘制这些部分，实时更新水波、倒影和国旗。调整这部分位置时，修改 `src/data` 或 `src/map` 中的相应数据后重新生成工程。楼高、窗洞进深、屋面构造和部分装饰按现有资料估算。

中心花园的草坡和石阶由同一张高程网格生成。修改 `src/map/gardenTerrain.ts` 后，运行 `npm run model:check` 检查步道坡度、铺装路、池岸、练习区和景观底座，再从「走上石阶」和「走到桥头」查看踏石和树影。树木的分枝、叶簇和远近细节由 `src/map/canopy.ts` 控制。`bark.ts` 负责树干和树皮，`planting.ts` 与 `sward.ts` 负责贴着地形生长的草丛。

翠湖桥头的阔叶灌木由 `bridgeHedge.ts` 生成，近看能看到成对生长的叶片和叶脉，拉远后会减少细枝数量。`gardenLight.ts` 按叶簇位置分别估算直射阳光和天空光的遮挡。桥面和林下步道的受光参数在 `campusScene.ts` 中单独设置。科学楼朝花园一面的漫射光和玻璃反光共用 `gardenLight.ts` 中的庭院采光估算，随墙面朝向和位置变化。

中心花园的树位、路灯和主要岸石记录在 `src/map/gardenLayout.ts`。核对时先看漫游的正北俯视图，以博学楼、体育馆、翠湖桥和围网拐角为参照，再用环绕视角、花园特写和桥头视角检查纵深。树冠会偏离树干，林下遮挡处按树群估算。长亭和石阶沿用校友确认的布局，高尔夫练习区内保留净空。

核对翠湖一带时，从「中心花园」看博学楼转角的高树，再到「翠湖桥」检查垂柳、灌木与桥面投影。`canopy.ts` 生成树干和树冠，`willow.ts` 生成临水垂枝。网页里两处水面共用一次镜像渲染，`gardenWater.ts` 根据观察角度和波纹调整倒影。

砖墙和窗玻璃的基础贴图由 `tools/blender/materials.py` 生成。博学楼教室的左右窗格分别模拟透光、卷帘和布帘。窗帘开合按窗洞位置固定，仅作示意。修改砖缝、窗洞或百叶后，需要重新生成 GLB。`tools/blender/geometry.py` 根据建筑间的遮挡估算墙面能接收到的天空光。`src/map/naturalTextures.ts` 在网页中叠加天空光和地面反光，并控制草色与墙面风化纹理。`facadeReflection.ts` 在镜头停稳时为附近一面外墙计算倒影。可从花园看博学楼南立面，检查遮阳条是否挡窗，再转到翠湖桥头看林下草叶。

### 怎样核对实景

点击方正广场可以看到博学楼西立面，点击学校大门可以从街道一侧看校名墙。选择祖冲之亭时，镜头落在博学楼和亭子之间。想核对方位或间距，可以切回俯视地图。

三维模式中，选择中心花园、翠湖桥、博学楼或学校大门，点画面下方的脚印按钮，可分别从石阶、桥头、南门和校名墙附近观察细节。地面视角下仍可拖动和缩放。

| 地点 | 照片或全景里可见的细节 | 建模依据 |
| --- | --- | --- |
| 博学楼 | 西侧玻璃幕墙、浅色石材框架、竖排楼名，南侧金属遮阳和门厅 | [广场侧照片](https://www.cnpp100.com/uploads/allimg/180910/1-1P9101G3460-L.jpg)、[方正广场实景](https://www.720yun.com/t/ffvkshrlg1q?scene_id=50100821)、[博学楼门口实景](https://www.720yun.com/t/ffvkshrlg1q?scene_id=50100813) |
| 学校大门 | 伸缩门、深色石墙、路桩和宿舍转角百叶 | [2022 年校门街景](https://commons.wikimedia.org/wiki/File:Second_High_School_Attached_to_Beijing_Normal_University_(20220324133310).jpg) |
| 祖冲之亭 | 抱柱楹联、彩绘檐口、弧形坐凳、亭侧塑像和垂柳 | 校友提供的「二附真理」实景照，另见[校方校园风光](https://www.shsbnu.net/html/1/news/202006/n3073.html) |
| 艺术宫 | 折角立面上的绿色浮雕和入口竖向金属构件 | [校方艺术宫外景](https://www.shsbnu.net/upload_dir/editor/201304/20130424152957895.jpg) |
| 体育馆 | 主席台上方的八扇格栅窗、浅色装饰带和两侧长窗 | [运动会照片](https://www.sohu.com/a/338256316_774027)、[校方开学典礼](https://www.shsbnu.net/html/1/news/20230901/n3422.html) |

立面构件由 [frontages.py](tools/blender/frontages.py) 生成。艺术宫浮雕和亭柱描金用照片中的可见轮廓重建，数据保存在 `arts-relief.json` 和 `inscriptions.json`。透视和遮挡会影响轮廓，柱联只复原可辨的笔画。照片拍摄时间不同，绿化、门扇开合和光线按场景表现调整。

中心花园以「学子履印」实景和校友平面图为依据。沿溪缓坡带动石阶和树木一起起伏，水面、铺装和石刻基座保持水平。[PR #12](https://github.com/NemoArce2007/shsbnu-campus-map/pull/12) 的模拟航拍用于对照群树疏密、林下光影、桥头构图和立面采光。树种、树高、坡度及部分屋顶设备均为估算。

## 浏览地图

- 三维地图采用轻透视，可拖动旋转、滚轮缩放、右键拖动平移。触屏支持拖动与双指缩放。三维比例尺按视图中心附近的地面换算，俯视地图采用正北朝上的正交投影。
- 点击建筑、场地或地图标记查看详情。地点索引也支持搜索别称和部分楼内空间，例如「乒乓球馆」或「化学实验室」。图层菜单可切换标注、OSM 边界和周边建筑。
- 带实景资料的点位可打开对应的 720 云场景。学术报告厅链接到甬道，并提供厅内场景参考。实景服务及场景展示权限由 720 云提供。
- 点击「航拍漫游」在新标签页浏览 Blender 模拟航拍，原地图保留当前地点和视角。左右拖动可切换 60 个环绕视角，也可以俯视校园、查看地标，或从操场和中心花园切换到地面机位。点击「环飞」后才会加载 52 秒视频。
- 航拍使用 zyan0 独立渲染的画面，无法随实时模型的修改自动更新。查看花园特写和桥头视角可分别打开 `tour/index.html#garden` 和 `tour/index.html#bridge`。

## 作者

徐赫铖，北京师大二附中 2025 届 11 班校友。本项目用 3D 地图记录高中本部的建筑、场地和校园角落，方便同学和校友在线回看。微信二维码在网站右上角的「关于作者」，添加时请备注班级和来意。[GitHub 主页](https://github.com/NemoArce2007)

## 赞助商

<table>
  <tr>
    <td align="center" valign="middle" width="160">
      <a href="https://yu3jia.top/"><img src=".github/assets/sponsors/gpt.svg" alt="GPT" width="30" />&nbsp; <img src=".github/assets/sponsors/claude.svg" alt="Claude" width="30" />&nbsp; <img src=".github/assets/sponsors/gemini.png" alt="Gemini" width="30" /></a>
    </td>
    <td valign="middle">
      感谢<strong>御三家</strong>为本站提供域名解析和代码托管支持。御三家提供 GPT、Claude、Gemini、Grok 等海外 AI 会员代充服务。<a href="https://yu3jia.top/">访问御三家</a>
    </td>
  </tr>
</table>

## 参与贡献

特别欢迎有过**人工智能社、航模社、摄影社**经历的同学来补充校园素材。实景照片、航拍画面、建筑外立面与屋顶参考、点位名称和校内步道纠正都欢迎。提交素材时可以附上拍摄时间、拍摄方向和楼栋名称，方便和现有地图对照。[提 Issue](https://github.com/NemoArce2007/shsbnu-campus-map/issues/new/choose) · [提交 PR](https://github.com/NemoArce2007/shsbnu-campus-map/pulls)

如果这个项目对你有用，也欢迎在 GitHub 点个 Star。[给项目点 Star](https://github.com/NemoArce2007/shsbnu-campus-map)

### 提交 PR

1. 说明改了什么，以及涉及哪些楼栋、点位或功能。
2. 附上修改前和修改后的桌面端截图。对比地图场景时，尽量使用相同的窗口尺寸、视角和缩放比例。
3. 预估风险和影响，例如对其他地点标注、页面交互、移动端显示或渲染性能的影响。

## 数据和比例

- `src/data/osm.json` 是 2026 年 12 月 8 日核对使用的 OSM 路、面数据，保留要素编号和相关标签。`points` 为 Web Mercator 19 级局部像素坐标，原点为 `(110492793, 50831738)`。Three.js 以校区纬度换算相对米制比例。
- `src/data/campus.ts` 管理场景坐标、点位名称、别称和证据链接。食堂、学生宿舍、科创楼、科学楼等点位采用核对后的名称。校方及校友确认信息与 OSM 原始标签分开保存。
- 中心花园的长亭、高尔夫练习区、水景、石阶和地标位置参考校友提供的校园平面图，部分楼内空间也据此整理。花园步道、科创楼与科学楼之间的铺装通道及两栋楼的局部轮廓经室外实测图核对。长亭按资料近似建模。[Metashape 室外实测图](https://github.com/NemoArce2007/shsbnu-campus-map/issues/2)
- `src/map/entrances.ts` 记录陈青阳学长平面图上的 22 组首层外门。另两处蓝框分别是质朴楼教学演示厅内门和博学楼与笃志会堂的连接门，见地点详情。图中门位按所在墙面定位，门宽、高度和离墙角的距离均为估算。外挂楼梯和操场分隔门单独建模。
- `src/map/campusScene.ts` 生成地面和环境。`tools/blender/` 读取 `campusBuildings.ts` 的布局，构建有进深的窗洞、屋顶和园林小品。`blenderCampus.ts` 加载带 Meshopt 压缩的 GLB，按缩放比例切换细节。模型下载或解码失败时，自动启用原有的程序建模。
- 页眉用校方视觉形象识别手册 A1-06 的中英文简称横式标准组合，浏览器图标使用 A1-01 校徽。界面以 A2-01 标准蓝 `#0055A0` 为主，配合 A2-02 的深蓝 `#14326E` 和天蓝 `#46B9EB`。
- 3D 模型和地点索引所需数据随应用提供。WebGL 不可用时可以查看平面核对图和地点索引。

© OpenStreetMap 贡献者，数据采用 ODbL 许可。[OSM 许可与署名](https://www.openstreetmap.org/copyright)

[学校官网](https://www.shsbnu.net/) · [OSM 校园范围](https://www.openstreetmap.org/way/556779106) · [720 云校园实景](https://www.720yun.com/t/ffvkshrlg1q?scene_id=50100817)

## 建筑外观核对

| 建筑 | 模型参考 |
| --- | --- |
| 学生食堂 | 外景可核对红砖、深框横窗、浅色腰线、东端玻璃楼梯间与低层玻璃框架。[校方餐厅介绍](https://www.shsbnu.net/html/1/news/202006/n3071.html) · [720 云食堂和羽毛球场](https://www.720yun.com/t/ffvkshrlg1q?scene_id=51018671) |
| 学生宿舍 | 校方照片与操场全景能对上灰白板面、蓝灰横窗、黄绿色百叶、深灰基座和屋顶机房。[校方宿舍介绍](https://www.shsbnu.net/html/1/news/202006/n3072.html) · [720 云操场](https://www.720yun.com/t/ffvkshrlg1q?scene_id=50100817) |
| 质朴楼 | 核对临羽毛球场的砖红墙、灰石基座、独立窗和箱形入口雨棚。[720 云羽毛球场](https://www.720yun.com/t/ffvkshrlg1q?scene_id=51018671) |
| 教工宿舍 | 按操场侧全景表现橘红墙、浅灰窗带与五排窗，按卫星影像建模两翼灰色坡顶。[720 云操场](https://www.720yun.com/t/ffvkshrlg1q?scene_id=50100817) |
| 博学楼、学术报告厅与笃志会堂 | 博学楼南侧入口临中心花园，西侧入口临方正广场，西门的灰色金属雨棚、玻璃门和台阶参考实景。报告厅按校友确认留出与博学楼之间的室外间距，北侧与质朴楼大致齐平。[720 云博学楼入口](https://www.720yun.com/t/ffvkshrlg1q?scene_id=50100813) · [720 云方正广场](https://www.720yun.com/t/ffvkshrlg1q?scene_id=50100821) |
| 体育馆 | 主席台中部为红褐色台身，两侧有灰色台阶，后墙设格栅窗。东墙南端靠近科创楼处有一组门，东北角有红砖折返外梯。台阶级数和平台进深按照片估算。[开学典礼正面照](https://www.sohu.com/a/338256316_774027) · [校方开学典礼](https://www.shsbnu.net/html/1/news/20230901/n3422.html) · [720 云方正广场](https://www.720yun.com/t/ffvkshrlg1q?scene_id=50100821) · [720 云博学楼门口](https://www.720yun.com/t/ffvkshrlg1q?scene_id=50100813) |
| 操场东南角 | 运动会照片可见红色高低单杠和灰色栅栏。校友指出科创楼西南角与南侧围栏之间有一道分隔操场与校内通道的门。单杠数量、门扇样式和尺寸为估算。[校方第 76 届运动会](https://www.shsbnu.net/html/1/news/202110/n1612.html) · [跨栏比赛照片](https://www.shsbnu.net/upload_dir/cms/news/202110/20/6404ec636b82c31a96690c6c58217802.jpg) |
| 艺术宫、科学楼 | 白色折角板面、绿色题字和玻璃连廊参考校方照片。艺术宫西侧通向二层的折返梯按校友平面图定位，材质和平台高度为估算。科学楼屋面依据卫星图分色，银白圆顶依据天文馆资料建模。[艺术宫外观](https://www.shsbnu.net/upload_dir/editor/201304/20130424152957895.jpg) · [校方天文馆](https://www.shsbnu.net/html/1/news/202005/n3067.html) |
| 科创楼 | 绿色长屋面与银灰短跨可从卫星图中辨认。活动照片主要提供室内与用途证据，侧立面采用简化建模。[北师大科创中心报道](https://news.bnu.edu.cn/zx/xzdt/baa7cbdd09334756bce33b7abf30b473.htm) |
| 室外乒乓球台 | 校友回忆球台在科创楼北侧两门之间。实测图可核对楼前铺装，无法辨清球台总数，暂沿楼布置两张。尺寸参考[国际乒联规则第 2 章](https://db.ittf.com/sites/default/files/public/2026-02/2026_Statutes_v1_consolidated_clean.pdf#page=39)，颜色和摆向为示意。 |
| 高尔夫练习区 | [校方体育场馆介绍](https://www.shsbnu.net/html/1/news/202006/n3081.html)提及室外练习场地。白色围网按校友指认沿花园东南侧场地边界布置，网高、立柱间距和临艺术宫的开口为估算。[校友实测图](https://github.com/NemoArce2007/shsbnu-campus-map/issues/2) |
| 学校大门 | 从新街口外大街看，深色磨光石柱夹着栏门，南侧是带金色题字的校名墙。[北师大校工会校门照片](https://gh.bnu.edu.cn/xw/4cb493f187d74409bc2a26686545271c.html) · [720 云校门外景](https://www.720yun.com/t/ffvkshrlg1q?scene_id=50100849) |
| 祖冲之亭与半身像 | 从博学楼看向亭口，半身像在左侧。匾额、圆瓦檐、两级踏步、红色弧形靠背和深色雕像底座参考校友提供的「二附真理」照片。不同照片中的座椅有差异，模型采用与半身像同框的样式。雕像细节、间距和朝向角度为估算，未补写楹联小字。[校方校园十景](https://www.shsbnu.net/html/1/news/202006/n3073.html) · [校友实测图](https://github.com/NemoArce2007/shsbnu-campus-map/issues/2) |
| 中心花园、翠湖桥 | 西侧缓坡和嵌入草地的分段石板参考「学子履印」照片。坡高没有实测数据。翠湖与西侧水系分别保留水面轮廓，近景模拟卵石岸、风纹和倒影。桥栏、红色铺面和园灯参考实景，桥位结合 OSM 水面估算。[720 云中心花园](https://www.720yun.com/t/ffvkshrlg1q?scene_id=50100852) |
| 篮球场、方正广场 | 两片球场的篮架沿东西方向相对，位置参考校友实测图。篮架、广场铺装和红色方砖参考实景，器材尺寸为估算。[校友实测图](https://github.com/NemoArce2007/shsbnu-campus-map/issues/2) · [720 云方正广场](https://www.720yun.com/t/ffvkshrlg1q?scene_id=50100821) |
| 伯仲硅木 | 位于中心花园西北角。按校友指认，说明石朝向博学楼，两截硅化木立在说明石与树丛之间。造型参考校方照片，间距为估算，碑文未辨清。[校方校园十景](https://www.shsbnu.net/html/1/news/202006/n3073.html) |
| 校训石、三色帆 | 校训石参考「训石铭心」实景，保留扁长石形、浅色石纹和绿色竖排刻字。三色帆参考「扬帆远航」实景，绘出三片弯曲金属格栅和横向支架，尺寸和背面细节由照片估算。[校方校园十景](https://www.shsbnu.net/html/1/news/202006/n3073.html) |

屋顶布局采用 2026 年 1 月 11 日 Esri／Vantor 卫星影像校对。楼高、不可见立面、围栏分段和材质规格仍是估算。来源照片与全景仅用于对照，运行时使用本地生成的建筑模型。

## 许可

项目源代码采用 MIT 许可。OpenStreetMap 数据继续采用 ODbL 1.0 许可，相关署名见上文。校方视觉标志、第三方品牌标志和作者微信二维码保留各自权利。[MIT 许可证](LICENSE) · [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)

## 致谢

感谢**北师大二附中人工智能交叉实验室**。

感谢 **25 届 2 班付子诚同学**大力宣传与推广。

感谢 **24 届 3 班陈青阳学长**提供高中本部校园平面图，帮助核对中心花园长亭、高尔夫练习区、建筑门位、外挂楼梯和部分楼内布置。

感谢 **jin-yk** 提供 Metashape 室外实测图，帮助校正科创楼、科学楼及相邻步道的位置。他还建议三维地图采用透视投影，首页据此改用轻透视。[Issue #2](https://github.com/NemoArce2007/shsbnu-campus-map/issues/2) · [Issue #7](https://github.com/NemoArce2007/shsbnu-campus-map/issues/7)

感谢 [**zyan0**](https://github.com/zyan0) 在 [PR #12](https://github.com/NemoArce2007/shsbnu-campus-map/pull/12) 中制作并贡献「航拍漫游」页面、60 个环绕视角、地标特写和 52 秒环飞视频。他的模拟航拍也为实时地图的树冠层次、林下光影、草坡、翠湖桥头、操场铺面、建筑立面材质和屋顶设备提供了视觉参考。具体高度、树位和设备尺寸仍为估算。
