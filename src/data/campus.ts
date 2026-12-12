import snapshot from './osm.json'

export type Point = readonly [x: number, z: number]
export type Category = 'building' | 'ground' | 'facility'
export type Tone = 'study' | 'life' | 'sport' | 'garden'
export type Source = { title: string; href: string }

export interface Place {
  id: string
  name: string
  category: Category
  tone: Tone
  area: string
  at: Point
  height: number
  priority: number
  description: string
  aliases?: string[]
  interior?: string[]
  panorama?: number
  sources: Source[]
}

interface Way {
  id: number
  tags: Partial<Record<'name' | 'building' | 'building:levels' | 'leisure' | 'natural' | 'sport' | 'highway' | 'amenity', string>>
  points: Point[]
}

export const ways: Way[] = snapshot.map((way) => ({
  ...way,
  points: way.points.map(([x, z]) => [x, z]),
}))
const wayIndex = new Map(ways.map((way) => [way.id, way]))

export function footprint(id: number): Point[] {
  const way = wayIndex.get(id)
  if (!way) throw new Error('OSM way missing from campus snapshot: ' + id)
  return way.points
}

export const mapBounds = { west: -110, east: 1045, north: -47, south: 818 }

// Share the two fence runs bounding the rubber surface south of the track.
export const courtEastFence: Point[] = [[444, 641], [450, 772], [382, 776], [378, 696], [369, 697], [364, 789]]
export const courtWestFence: Point[] = [[95, 668], [108, 640]]
// Approximate physical fence beside the perimeter buildings. Both ends meet the modeled gate.
export const campusFence: Point[] = [
  [57, 131], [50, 41], [946, -4], [976, 613], ...courtEastFence,
  [144, 802], [101, 782], ...courtWestFence, [90, 279], [101, 278],
]
export const bridgeLandings: [Point, Point] = [[728, 315], [735, 342]]

// The survey resolves the ends of the southern buildings and the paths between them.
// The raw OSM ways remain available for attribution and comparison.
const [, , , scienceCorner, artWest, artNorthwest, artNortheast, artShoulder, artEast, artSoutheast] = footprint(665145010)
const artSouthwest: Point = [
  artWest[0] + (scienceCorner[0] - artWest[0]) * (artSoutheast[1] - artWest[1]) / (scienceCorner[1] - artWest[1]),
  artSoutheast[1],
]
export const southeastFootprints = {
  innovation: [[435, 566], [438, 613], [687, 600], [684, 555]],
  science: [
    [725, 530], [771, 528], [790, 510], [854, 503], artSouthwest, artSoutheast,
    [940, 592], [783, 599], [782, 590], [729, 592],
  ],
  art: [artSouthwest, artWest, artNorthwest, artNortheast, artShoulder, artEast, artSoutheast],
} satisfies Record<string, Point[]>
export const observatoryPosition: Point = [780, 546]
export const southCourt: Point[] = [
  [545, 532], [575, 515], [697, 510], [729, 486], [827, 482], [830, 499], [781, 512],
  [771, 528], [725, 530], [729, 592], [782, 590], [783, 601], [710, 605],
  [705, 585], [686, 586], [684, 555], [545, 561],
]

// The alumni plan identifies the use of the individual garden areas. The survey
// ties their paths and edges to the surrounding buildings and the existing bridge.
export const gardenFootprint: Point[] = [
  [565, 269], [613, 267], [617, 275], [712, 269], [729, 260], [772, 258],
  [775, 271], [801, 269], [810, 349], [817, 376], [824, 380], [829, 481],
  [735, 488], [729, 505], [698, 509], [584, 515], [575, 506],
]
export const gardenJunction: Point = [729, 381]
// The short closing edge opens onto the paved approach by the art gallery.
export const golfGreen: Point[] = [
  [813, 464], [813.6, 477.7], [739, 484], [734, 403],
  [742, 388], [811, 384], [817, 390], [821.2, 463.4],
]
export const tableTennisPosition: Point = [613, 543]
export const longPavilionRing: [Point, Point, Point, Point] = [
  [644.5, 457.4], [672.5, 436.4], [679.5, 445.6], [651.5, 466.6],
]

// The alumni drawing shows a separate pool to the west and a channel under the bridge.
const cuihuLake = footprint(1488785340)
export const cuihuWater: Point[] = [
  ...cuihuLake.slice(0, 5),
  [709, 322], [701, 322], [694, 325], [689, 330], [685, 330], [682, 323], [676, 319],
  [670, 320], [667, 323], [669, 327], [673, 330], [677, 335], [685, 339], [696, 337], [706, 331],
  ...cuihuLake.slice(5, -1),
]
export const westGardenWater: Point[] = [
  [617, 307], [611, 311], [608, 316], [607, 335], [612, 340], [619, 342], [621, 359],
  [615, 364], [614, 373], [620, 384], [624, 386], [629, 385], [631, 382], [626, 374],
  [625, 367], [629, 364], [642, 365], [652, 362], [656, 357], [656, 347], [652, 339],
  [646, 336], [625, 335], [618, 333], [619, 318], [624, 312], [622, 308],
]
export const westGardenWaterIsland: Point[] = [[630, 342], [642, 342], [646, 348], [646, 355], [643, 357], [632, 357]]
export const mottoStonePosition: Point = [677, 288]
// Approximate area identified by alumni. The tree canopy obscures the bases in the survey.
export const petrifiedWoodPosition: Point = [591, 277]
export const sailsPosition: Point = [703, 362]

// Open runs leave a break where the footstones meet the main paved walk.
export const gardenStepPaths: Point[][] = [
  [
    [573, 297], [594, 297], [621, 296], [635, 299], [649, 307], [655, 313], [657, 330],
    [661, 338], [666, 347], [675, 354], [683, 360], [688, 367], [688, 375], [691, 382], [694, 388], [692, 397],
  ],
  [
    [690, 407], [686, 417], [677, 427], [666, 435], [656, 443], [647, 453], [639, 463], [629, 471],
    [621, 482], [614, 488], [603, 489], [590, 490], [578, 491],
  ],
  [[788, 349], [796, 354], [804, 357], [811, 358]],
]
export const gardenPaths: { points: Point[]; width: number }[] = [
  { points: [[755, 253], [756, 263]], width: 1.88 },
  { points: [[722, 254], [724, 288], bridgeLandings[0]], width: 2.08 },
  { points: [bridgeLandings[1], [732, 361], gardenJunction, [727, 420], [730, 455], [732, 483], [731, 512]], width: 2.16 },
  { points: [gardenJunction, [775, 378], [813, 376], [831, 380]], width: 2.24 },
  { points: [[624, 513], [634, 496], [639, 478], [648, 462], [663, 451], [676, 441], [693, 437], [711, 433], [727, 420]], width: 1.58 },
  { points: [[567, 400], [605, 399], [630, 400], [652, 395], [672, 397], [688, 403], [695, 415], [693, 428], [690, 437]], width: 1.24 },
  { points: [[652, 395], [657, 384], [664, 376], [666, 367], [663, 357], [663, 351]], width: 0.92 },
]

const metersPerPixel = 40075016.686 * Math.cos(39.95866 * Math.PI / 180) / (256 * 2 ** 19)

export function toWorld([x, z]: Point): Point {
  return [(x - 465) * metersPerPixel, (z - 385) * metersPerPixel]
}

export function distanceToWorld(pixels: number): number {
  return pixels * metersPerPixel
}

export const categoryNames: Record<Category, string> = {
  building: '楼栋',
  ground: '室外场地',
  facility: '校园设施',
}

export const osmCopyright = 'https://www.openstreetmap.org/copyright'
export const osmWay = (id: number): string => 'https://www.openstreetmap.org/way/' + id
export const panoramaUrl = (id: number): string => 'https://www.720yun.com/t/ffvkshrlg1q?scene_id=' + id
export const campusPanorama = panoramaUrl(50100817)
export const school = 'https://www.shsbnu.net/'
const athletics: Source = { title: '校方第 76 届运动会照片', href: school + 'html/1/news/202110/n1612.html' }
const campusScenery: Source = { title: '校方校园十景', href: school + 'html/1/news/202006/n3073.html' }
const campusSurvey: Source = {
  title: '校友 Metashape 室外实测图',
  href: 'https://github.com/NemoArce2007/shsbnu-campus-map/issues/2',
}

export const mapSources: Source[] = [
  { title: 'OpenStreetMap 校园轮廓', href: osmWay(556779106) },
  { title: '720 云校园实景', href: campusPanorama },
  { title: '北京师大二附中官网', href: school },
  campusSurvey,
  { title: 'Esri／Vantor 影像日期', href: 'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/identify?geometry=116.3661%2C39.9586&geometryType=esriGeometryPoint&sr=4326&layers=all&tolerance=1&mapExtent=116.36468%2C39.95782%2C116.36756%2C39.95966&imageDisplay=1140%2C870%2C96&returnGeometry=false&f=pjson' },
]

export const places: Place[] = [
  {
    id: 'canteen', name: '学生食堂', category: 'building', tone: 'life',
    area: '校园西北侧', at: [205, 78], height: 11.8, priority: 2,
    aliases: ['餐厅', '饭堂'],
    description: '食堂位于林荫道北侧，东邻户外羽毛球场。暖红砖面、深色横窗、浅色腰线和东端玻璃楼梯间均可在校方视频和实景中对照。',
    interior: ['点餐区', '就餐区'],
    panorama: 51018671,
    sources: [{ title: '学校餐厅', href: school + 'html/1/news/202006/n3071.html' }, { title: 'OSM 建筑轮廓', href: osmWay(1474663061) }],
  },
  {
    id: 'dorm', name: '学生宿舍', category: 'building', tone: 'life',
    area: '操场西侧', at: [153, 403], height: 28.9, priority: 5,
    aliases: ['住宿生', '宿舍楼'],
    description: '操场西侧的高中部学生宿舍。面向操场的立面是浅灰墙面、蓝灰带窗与黄绿色横向百叶，上方是浅灰平顶及退台机房。',
    sources: [{ title: '校方宿舍楼外景', href: school + 'html/1/news/202006/n3072.html' }, { title: '720 云操场外景', href: campusPanorama }, { title: 'OSM 建筑轮廓', href: osmWay(297127786) }],
  },
  {
    id: 'innovation', name: '科创楼', category: 'building', tone: 'study',
    area: '体育馆南侧', at: [562, 584], height: 14.6, priority: 3,
    aliases: ['科创中心', '机器人实验室', '航空航天实验室'],
    description: '体育馆南侧的长楼，也称科创中心。北侧有两处入口，东端与科学楼隔着铺装通道。屋顶西段为银灰色，东段为深绿色。',
    interior: ['畅飞工作室与智飞工作室', '加工坊'],
    sources: [{ title: '北师大科创中心报道', href: 'https://news.bnu.edu.cn/zx/xzdt/baa7cbdd09334756bce33b7abf30b473.htm' }, campusSurvey, { title: 'OSM 建筑轮廓', href: osmWay(665145007) }],
  },
  {
    id: 'science', name: '科学楼', category: 'building', tone: 'study',
    area: '校园东南侧', at: [856, 563], height: 20.7, priority: 4,
    aliases: ['科学实验', '生物实验室', '物理实验室', '化学实验室'],
    description: '中心花园东南侧的教学建筑。西翼屋顶有银白色天文圆顶，靠近圆顶的北侧和楼东端各有一处入口。',
    interior: ['化学实验室', '化学准备室'],
    panorama: 50100832,
    sources: [{ title: '学校天文馆', href: school + 'html/1/news/202005/n3067.html' }, campusSurvey, { title: 'OSM 建筑轮廓', href: osmWay(665145010) }],
  },
  {
    id: 'boxue', name: '博学楼', category: 'building', tone: 'study',
    area: '中心花园北侧', at: [682, 181], height: 22.1, priority: 1,
    aliases: ['教学楼', '博学楼西侧入口', '博学楼西门'],
    description: '北侧长楼与东翼连成一体。面向中心花园的南侧入口有玻璃门和雨棚。西侧入口面向方正广场，设有金属雨棚、玻璃门和浅台阶。',
    interior: ['公用教室', '会议室与接待室', '校友会'],
    panorama: 50100813,
    sources: [{ title: '校方博学楼资料', href: 'https://3w.shsbnu.net/cmsWebsiteAction.fo?columnid=424&method=sdmhList' }, { title: 'OSM 建筑轮廓', href: osmWay(665144997) }, { title: '720 云方正广场实景', href: panoramaUrl(50100821) }],
  },
  {
    id: 'zhipu', name: '质朴楼', category: 'building', tone: 'study',
    area: '林荫道北侧', at: [657, 66], height: 14.3, priority: 9,
    description: '林荫道北侧的独立长楼。面向羽毛球场的西端可辨认出暖砖红墙、灰石基座、独立矩形窗和箱形雨棚。',
    interior: ['教学演示厅（图示 100 座），东侧内门连向门厅', '医务室'],
    panorama: 50100846,
    sources: [{ title: '720 云羽毛球场外景', href: panoramaUrl(51018671) }, { title: 'OSM 建筑轮廓', href: osmWay(665145004) }],
  },
  {
    id: 'gym', name: '体育馆', category: 'building', tone: 'sport',
    area: '操场与中心花园之间', at: [478, 426], height: 15.5, priority: 6,
    aliases: ['篮球馆', '羽毛球馆', '创艺空间', '主席台', '体育馆外梯', '体育馆外挂楼梯'],
    description: '体育馆西侧面向操场，红褐色主席台两侧及后方是阶梯看台。北门朝向方正广场，东侧靠近科创楼的走廊尽头另有一扇门，东北角设有外梯。',
    interior: ['篮球馆与地下羽毛球馆', '乒乓球馆与体操房', '看台'],
    panorama: 50100843,
    sources: [athletics, { title: '校方开学典礼主席台照片', href: school + 'html/1/news/20230901/n3422.html' }, { title: '校方体育场馆介绍', href: school + 'html/1/news/202006/n3081.html' }, { title: '720 云操场外景', href: campusPanorama }, { title: 'OSM 建筑轮廓', href: osmWay(665145000) }],
  },
  {
    id: 'art', name: '艺术宫', category: 'building', tone: 'study',
    area: '中心花园东侧', at: [895, 441], height: 16.4, priority: 11,
    aliases: ['艺术宫展廊', '艺术宫外梯', '艺术宫外挂楼梯'],
    description: '科学楼北端的白色折角楼体，外墙有绿色题字，花园侧连接银灰金属与玻璃的低体块。屋顶白边与深绿色内区可在影像中辨认。',
    interior: ['一层艺术活动厅', '二层艺术报告厅（图示 300 座）', '西侧折返楼梯通往二层'],
    sources: [{ title: '校方艺术宫外景照', href: school + 'upload_dir/editor/201304/20130424152957895.jpg' }],
  },
  {
    id: 'staff', name: '教工宿舍', category: 'building', tone: 'life',
    area: '校园西南侧', at: [250, 755], height: 17.5, priority: 12,
    aliases: ['教师宿舍'],
    description: '操场西南侧的 L 形楼体。操场侧可见橘红墙面及浅灰窗带，卫星影像显示两翼的灰色坡屋顶。',
    sources: [{ title: '720 云操场外景', href: campusPanorama }, { title: '学校历史沿革', href: 'https://3w.shsbnu.net/cmsWebsiteAction.fo?columnid=415&method=sdmhList' }, { title: 'OSM 连体轮廓', href: osmWay(680030074) }],
  },
  {
    id: 'track', name: '操场', category: 'ground', tone: 'sport',
    area: '校园西侧', at: [311, 410], height: 1.3, priority: 0,
    aliases: ['足球场', '田径场', '运动场', '跑道', '单杠区', '操场分隔门', '操场隔离门'],
    description: '高中本部的 200 米田径场。跑道围绕中央足球场，南北两端靠近室外球场。科创楼西侧有一排高低单杠，南端的栅栏门将操场与校内通道隔开。',
    panorama: 50100817,
    sources: [athletics, { title: '校方体育场馆介绍', href: school + 'html/1/news/202006/n3081.html' }, { title: 'OSM 场地轮廓', href: osmWay(665145429) }],
  },
  {
    id: 'garden', name: '中心花园', category: 'ground', tone: 'garden',
    area: '博学楼南侧', at: [679, 404], height: 1.8, priority: 7,
    aliases: ['小花园', '学子履印'],
    description: '博学楼、科学楼和体育馆之间的绿地。北侧有校训石、祖冲之亭和翠湖，西侧有独立水景，石板小径沿着草坡起伏。伯仲硅木和三色帆分布在步道旁，长亭在西南侧，高尔夫练习区在东南侧。',
    panorama: 50100852,
    sources: [campusScenery, campusSurvey, { title: 'OSM 绿地轮廓', href: osmWay(1488785339) }],
  },
  {
    id: 'garden-golf', name: '高尔夫练习区', category: 'ground', tone: 'sport',
    area: '中心花园东南侧 · 艺术宫西侧', at: [778, 436], height: 4.6, priority: 16,
    aliases: ['高尔夫球场', '室外高尔夫', '果岭'],
    description: '白色围网沿练习区边缘竖起，将场地与中心花园步道隔开。场地轮廓参考校友平面图与室外实测图，网高和开口位置为估算。',
    sources: [{ title: '校方体育场馆介绍', href: school + 'html/1/news/202006/n3081.html' }, campusSurvey],
  },
  {
    id: 'table-tennis', name: '室外乒乓球台', category: 'facility', tone: 'sport',
    area: '科创楼北侧 · 中心花园南侧', at: tableTennisPosition, height: 3.4, priority: 20,
    aliases: ['乒乓球桌', '乒乓球案', '室外乒乓球', '乒乓球区'],
    description: '从中心花园望向科创楼，球台在北侧两处入口之间。根据校友回忆，地图暂以两张球台示意，实际数量和摆向待核对。',
    sources: [campusSurvey],
  },
  {
    id: 'square', name: '方正广场', category: 'ground', tone: 'garden',
    area: '博学楼西侧', at: [452, 238], height: 1.1, priority: 10,
    description: '林荫道南侧的铺装广场，位于篮球场、博学楼与体育馆之间。地图上的铺装边界为示意。',
    panorama: 50100821,
    sources: [{ title: '2026 年校园开放日安排', href: 'https://www.zizzs.com/gk/zhongkao/220820.html' }],
  },
  {
    id: 'basketball', name: '篮球场', category: 'ground', tone: 'sport',
    area: '操场北侧', at: [263, 201], height: 1.1, priority: 13,
    description: '田径场北端、林荫道南侧的两片室外篮球场。',
    sources: [{ title: 'OSM 西侧球场', href: osmWay(665145427) }, { title: 'OSM 东侧球场', href: osmWay(665145428) }],
  },
  {
    id: 'badminton', name: '户外羽毛球场', category: 'ground', tone: 'sport',
    area: '学生食堂东侧', at: [413, 61], height: 1.1, priority: 15,
    description: '学生食堂与质朴楼之间的室外场地。位置可与 720 云实景和卫星影像对应，场地边线为示意。',
    panorama: 51018671,
    sources: [{ title: '校方体育场馆介绍', href: school + 'html/1/news/202006/n3081.html' }],
  },
  {
    id: 'volleyball', name: '排球场', category: 'ground', tone: 'sport',
    area: '操场南侧', at: [305, 669], height: 1.1, priority: 14,
    description: '操场南端、教工宿舍北侧的蓝色排球场。周围的棕红色地面与跑道外围相连。场地轮廓来自 OSM。',
    sources: [{ title: 'OSM 场地轮廓', href: osmWay(665145430) }, { title: '720 云操场外景', href: campusPanorama }],
  },
  {
    id: 'avenue', name: '林荫道', category: 'ground', tone: 'garden',
    area: '学校大门向东', at: [366, 135], height: 1.6, priority: 17,
    aliases: ['学校甬道', '主路', '门口甬道'],
    description: '从校门向东延伸的主通道，校方也称「学校甬道」。食堂和球场分布在道路两侧。',
    panorama: 50100835,
    sources: [{ title: '校方学校甬道资料', href: 'https://3w.shsbnu.net/cmsWebsiteAction.fo?columnid=421&method=sdmhList' }, { title: 'OSM 主通道', href: osmWay(1493908531) }],
  },
  {
    id: 'gate', name: '学校大门', category: 'facility', tone: 'garden',
    area: '新街口外大街', at: [54, 153], height: 3.2, priority: 8,
    aliases: ['校门', '入口'],
    description: '高中本部新街口外大街 12 号的临街入口。南侧深色磨光石墙上有金色「北京师大二附中」题字，门柱与深色栏门接向林荫道。',
    panorama: 50100849,
    sources: [{ title: '北师大校工会校门照片', href: 'https://gh.bnu.edu.cn/xw/4cb493f187d74409bc2a26686545271c.html' }, { title: '720 云校门外景', href: panoramaUrl(50100849) }],
  },
  {
    id: 'hall', name: '学术报告厅', category: 'facility', tone: 'study',
    area: '质朴楼东侧', at: [876, 72], height: 18.1, priority: 10,
    aliases: ['报告厅甬道', '讲座'],
    description: '报告厅位于质朴楼东侧，与博学楼之间留有室外间距。靠校园北边界的一侧大致与质朴楼对齐。720 云提供甬道和厅内全景。',
    interior: ['报告厅（图示 200 座）'],
    panorama: 50100848,
    sources: [{ title: '校方报告厅活动照', href: school + 'html/1/news/20260330/n5026.html' }, { title: '720 云厅内场景', href: panoramaUrl(50100847) }],
  },
  {
    id: 'auditorium', name: '笃志会堂', category: 'facility', tone: 'study',
    area: '博学楼东翼', at: [883, 303], height: 14.9, priority: 19,
    aliases: ['笃志学堂', '宣讲厅'],
    description: '博学楼东翼的宣讲空间。可打开「笃志会堂宣讲厅」全景。',
    interior: ['会堂（图示 700 座）', '北侧有通往博学楼的连接门'],
    panorama: 50100820,
    sources: [{ title: '校方活动报道', href: 'https://3w.shsbnu.net/cms/832/sdmh/news/2021-11/n44993.shtml' }],
  },
  {
    id: 'library', name: '图书馆／文心书屋', category: 'facility', tone: 'study',
    area: '博学楼内', at: [691, 225], height: 22.5, priority: 23,
    aliases: ['图书馆', '文心书屋', '阅览室'],
    description: '校园阅读空间。校方介绍同时列出图书馆总馆与文心书屋，点位表示所在楼栋。',
    sources: [{ title: '学校图书馆介绍', href: school + 'html/1/news/202006/n3080.html' }],
  },
  {
    id: 'observatory', name: '天文馆', category: 'facility', tone: 'study',
    area: '科学楼西翼屋顶', at: observatoryPosition, height: 25.7, priority: 13,
    aliases: ['天文圆顶', '天文台'],
    description: '科学楼屋顶的圆顶观测设施。校方天文社照片与卫星图上的圆顶可互相参照。',
    sources: [{ title: '校方天文馆介绍', href: school + 'html/1/news/202005/n3067.html' }],
  },
  {
    id: 'pond', name: '翠湖（碧池）', category: 'facility', tone: 'garden',
    area: '中心花园东北角', at: [753, 324], height: 0.9, priority: 21,
    aliases: ['水池', '池塘'],
    description: '中心花园东北侧的水景，祖冲之亭在北侧。西侧水道从翠湖桥下伸向园内，走向参考校友平面图。',
    sources: [{ title: 'OSM 水面轮廓', href: osmWay(1488785340) }, campusScenery],
  },
  {
    id: 'bridge', name: '翠湖桥', category: 'facility', tone: 'garden',
    area: '中心花园 · 翠湖', at: [731.5, 328.5], height: 1.58, priority: 22,
    aliases: ['小桥', '石桥', '拱桥'],
    description: '连接两岸步道的浅拱石桥，两侧有浅色石栏。桥位和比例按实景与 OSM 水面近似建模。',
    panorama: 50100852,
    sources: [{ title: '校方校园十景', href: school + 'html/1/news/202006/n3073.html' }, { title: '720 云中心花园实景', href: panoramaUrl(50100852) }],
  },
  {
    id: 'pavilion', name: '祖冲之亭', category: 'facility', tone: 'garden',
    area: '翠湖北侧', at: [756, 272], height: 5.2, priority: 20,
    aliases: ['祖冲之像', '祖冲之半身像'],
    description: '翠湖北侧的圆亭，入口和黑底金字的匾额朝向博学楼。从博学楼看过去，祖冲之半身像在亭子左侧的草地上。',
    sources: [{ title: '校方校园十景', href: school + 'html/1/news/202006/n3073.html' }, { title: 'OSM 亭子轮廓', href: osmWay(1491379803) }],
  },
  {
    id: 'motto-stone', name: '校训石', category: 'facility', tone: 'garden',
    area: '中心花园北侧', at: mottoStonePosition, height: 1.75, priority: 14,
    aliases: ['校训', '笃志博学质朴方正'],
    description: '位于中心花园北侧、祖冲之亭西边，刻字面朝向博学楼。四列绿色竖字自右向左读作「笃志、博学、质朴、方正」。',
    sources: [campusScenery, { title: '720 云博学楼门口实景', href: panoramaUrl(50100813) }],
  },
  {
    id: 'petrified-wood', name: '伯仲硅木', category: 'facility', tone: 'garden',
    area: '中心花园西北角', at: petrifiedWoodPosition, height: 2.1, priority: 16,
    aliases: ['硅化木', '硅木', '木化石'],
    description: '伯仲硅木面朝博学楼。说明石立在两截硅化木前，背后是靠近石板路的树丛。造型参考校方照片，位置按校友回忆估算。',
    sources: [campusScenery],
  },
  {
    id: 'three-sails', name: '三色帆', category: 'facility', tone: 'garden',
    area: '中心花园 · 主步道西侧', at: sailsPosition, height: 4, priority: 15,
    aliases: ['三色帆雕塑', '三帆'],
    description: '位于翠湖桥西南方向、园内石阶附近。三片高低错落的弧形金属网构成帆面，寓意学生德智体全面成长。',
    sources: [{ title: '校方三色帆雕塑介绍', href: 'https://3w.shsbnu.net/cms/832/sdmh/news/2013-04/n22284.shtml' }, campusScenery],
  },
  {
    id: 'garden-veranda', name: '长亭', category: 'facility', tone: 'garden',
    area: '中心花园西南侧', at: [662, 451.5], height: 3.7, priority: 18,
    aliases: ['长廊', '花园连廊', '连廊式亭子', '廊亭'],
    description: '校友平面图标为「长廊」。沿花园西南侧弯道由西南伸向东北，向东接往高尔夫练习区的主步道。亭顶、立柱和尺寸按示意建模。',
    sources: [campusSurvey],
  },
  {
    id: 'storage', name: '体育用品库', category: 'facility', tone: 'sport',
    area: '教工宿舍西端附近', at: [114, 678], height: 12, priority: 24,
    description: '点位标示教工宿舍西端附近的区域，具体入口未定位。',
    sources: [{ title: 'OSM 周边建筑轮廓', href: osmWay(680030074) }],
  },
]

export const placeIndex = new Map(places.map((place) => [place.id, place]))
