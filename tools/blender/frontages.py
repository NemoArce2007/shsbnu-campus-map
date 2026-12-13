"""Measured footprints with relief studies of the plaza and street elevations."""
import json
from math import cos
from pathlib import Path
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

from materials import pane_uv
from geometry import PLAN, X, Y, Z, at, part


class Elevation:
    """Metres from the observer's left end of an elevation. Positive d projects outward."""
    def __init__(self, key, left, right):
        ring = PLAN['traces'][key][0]
        self.left = at(ring[left])
        v = at(ring[right]) - self.left
        self.w, self.u = v.length, v.normalized()
        self.n = self.u.cross(Z)
        self.body = part(key, '沿街立面构架', pick=True)
        self.metal = part(key, '压条与收边', 'Alloy', 'near')
        self.stone = part(key, '石材分格', 'Cladding', pick=True)
        self.glass = part(key, '幕墙', 'Glazing', pick=True)

    def p(self, x, z, d):
        return self.left + self.u*x + Z*z + self.n*d

    def block(self, x, z, w, h, depth, front, color, fine=False):
        target = self.metal if fine else self.body
        target.box(self.p(x,z,front-depth/2), w,depth,h,color,self.u)

    def panel(self, mesh, x, z, w, h, d, color, uv=None, light=1.):
        if uv is None:
            u,v = mesh.tile
            uv = [(0,0),(w/u,0),(w/u,h/v),(0,h/v)]
        pts = [self.p(x+i*w/2,z+j*h/2,d) for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))]
        mesh.face(pts,color,uv,[.72*light,.72*light,light,light])

    def pier(self, x, z, w, h, front, color):
        self.block(x,z,w,h,front+.04,front-.008,'#c39a7a')
        self.panel(self.stone,x,z,w,h,front,color)
        self.block(x,z+h/2,w+.052,.064,front+.18,front+.08,'#e3cdb2',True)

    def grid(self, x, z, w, h, d, cols, rows, color, bar='#534942'):
        # Continuous reflections across the grid. The jambs, mullions and transoms
        # sit proud of the panes and cast actual shadows at oblique angles.
        self.block(x,z,w+.08,h+.06,d+.04,d-.02,'#23262a')
        for i in range(cols):
            a,b = i/cols,(i+1)/cols
            slot = 1 if cols >= 4 else (int(z)+i//4) % 4
            self.panel(self.glass,x+w*((a+b)/2-.5),z,w/cols,h,d,color,
                       pane_uv(slot,a,b),.92+.13*cos(7*x+3*i+z))
        for i in range(cols+1):
            self.block(x+w*(i/cols-.5),z,.069,h+.055,.10,d+.085,bar)
        for j in range(rows+1):
            self.block(x,z+h*(j/rows-.5),w+.09,.062,.09,d+.066,bar)


def west():
    # The entrance centre is shared with the surveyed doors and steel canopy.
    a = Elevation('boxue',0,5)
    cream, red = '#f0c69b','#8f4b32'
    a.pier(4.85,11.4,9.70,22.6,.53,cream)
    a.pier(9.13,11.49,1.64,22.78,1.13,'#f7d3a7')
    a.pier(19.48,11.22,3.52,22.24,1.035,cream)
    a.pier(13.86,14.74,7.96,14.94,.39,'#efc8a5')
    a.block(13.85,14.46,8.12,14.53,.46,.74,red)
    a.pier(13.85,14.48,7.56,14.0,.78,'#f2cca4')
    for j in range(7):
        z = 1.91+3.12*j
        a.grid(4.27,z,7.08,2.87 if not j else 2.52,.579,7,4,'#bddce4','#5c5a50')
        if j:
            a.block(4.25,z-1.52,7.74,.57,.32,.83,'#d5ac85')
            a.panel(a.stone,4.25,z-1.52,7.74,.55,.837,cream)
            a.block(4.25,z-1.28,7.72,.057,.15,.92,'#f8dbb7',True)
    # A rounded nose returns at the corner onto the tree-lined street.
    for j in range(24):
        p = a.p(.43,.11+j*.94,.51)
        a.body.rod(p,p+.931*Z,.44,'#e9c29b',sides=16)
    for i in range(4):
        z = 9.87+3.11*i
        a.grid(13.85,z,6.99,1.97,.799,6,1,'#a3c2d0')
        for side in (-1,1):
            a.block(13.85+side*3.63,z,.248,2.14,.24,.998,red)
        a.block(13.85,z+1.029,7.16,.103,.185,.97,'#92503a')
        a.block(13.85,z-.99,7.12,.08,.23,1.01,'#ccac8a',True)
    for j in range(6):
        z = 2.20+3.12*j
        a.grid(23.06,z,1.35,1.89,.098,2,2,'#9cbfc7')
        a.block(23.06,z-.97,1.59,.115,.29,.298,'#dfbc9e',True)
    # Two-storey glazed lobby behind the shallow entrance roof.
    a.grid(13.80,5.38,7.82,3.67,.106,6,2,'#72909a','#443732')
    for x in (10.43,17.17):
        a.grid(x,1.93,1.29,3.34,.117,2,2,'#7190a0')
    for side in (-1,1):
        x = 13.8+side*3.12
        a.metal.rod(a.p(x,3.77,3.12),a.p(x,5.66,.16),.034,'#c9c9bf')
    # The marker above the northern pier is a short stack of projecting fins.
    for j in range(5):
        a.block(9.31,20.37+.40*j,1.55-.11*j,.152,.72,1.80,'#79523d')
    for x in (1.32,4.2,7.26,9.32):
        a.metal.rod(a.p(x,22.6,.32),a.p(x,24.15,.32),.024,'#a1a396')

    s = Elevation('boxue',5,4)
    # Continuous silver brise-soleil and metal edging facing the garden.
    # The top storey is shorter. Centre the final three fins on the
    # spandrel between the two heads instead of crossing the upper windows.
    for k,y in enumerate([3.87,6.99,10.10,13.21,16.32,18.785]):
        for j in (-1,0,1):
            for l,r in ((.35,.71*s.w),(.77*s.w,s.w-.35)):
                s.block((l+r)/2,y+j*.086,r-l,.034,.45 if not k else .19,
                        .49 if not k else .23,'#9b9085',True)
    for i in range(17):
        x = 1.3+i*1.48
        s.block(x,3.69,.042,.16,.52,.52,'#a89787',True)
    # Stainless outdoor trough visible beside the southwestern windows.
    for c in (6.3,13.0):
        s.block(c,.81,5.86,.22,.53,.83,'#aba9a0',True)
        s.block(c,.92,5.71,.025,.39,.75,'#636766',True)
        for i in range(5):
            x = c+(i-2)*1.35
            s.block(x,.48,.052,.67,.053,.80,'#b9bcb7',True)
            s.metal.rod(s.p(x,1.18,.12),s.p(x,1.18,.59),.024,'#cbd1d0')
            s.metal.rod(s.p(x,1.18,.59),s.p(x,1.10,.59),.025,'#cbd1d0')
    # Paired metal-clad jambs, projecting header and downlights under the canopy.
    center = s.w*(1-.47)
    for x in (center-2.96,center+2.96):
        s.block(x,2.1,.24,2.97,.58,.62,'#dadad4')
        s.block(x,2.1,.11,2.97,.082,.67,'#71695c')
    s.block(center,3.55,6.30,.202,.59,.697,'#dddccf')
    for i in (-2,-1,0,1,2):
        s.block(center+1.18*i,3.624,.23,.045,.32,2.39,'#fff5da',True)


def street():
    facade = part('gate','不锈钢伸缩门与门柱','Alloy',pick=True)
    trim = part('gate','伸缩关节与反光环','Alloy','near')
    walk = part('gate','花岗岩路缘与铺装')
    u = (X*.06-Y).normalized()
    n = u.cross(Z)
    center = at((54,153))
    scale = PLAN['scale']*(1+.06**2)**.5
    ink, steel = '#24272b', '#b6b7b2'

    def p(x,z,d=0):
        return center + x*u + z*Z + d*n

    def bar(x,z,d,w,h,depth,color,target=facade):
        target.box(p(x,z,d),w,depth,h,color,u)

    start,end = -17*scale+.45,13*scale
    for d in (-.32,-.54):
        for z in (.26,1.53):
            bar((start+end)/2,z,d,end-start,.052,.067,ink)
    for i in range(16):
        x = start+(end-start)*i/15
        bar(x,.95,-.43,.051,1.39,.24,ink)
        if i % 3 == 0:
            trim.rod(p(x,.175,-.47),p(x,.175,-.29),.079,'#262422',sides=10)
            bar(x,1.665,-.42,.094,.08,.265,steel,trim)
        if i == 15:
            continue
        for j in range(2):
            for s in (-1,1):
                z = .60+.614*j
                d = -.282+.018*s
                facade.rod(p(x,z-.343*s,d),p(x+(end-start)/15,z+.343*s,d),.022,ink,sides=5)
            trim.rod(p(x+(end-start)/30,z,-.284),p(x+(end-start)/30,z,-.226),.033,steel,sides=6)
    bar(start-.22,.95,-.40,.44,1.68,.51,ink)
    bar(start-.22,.92,-.13,.37,1.55,.032,steel)
    bar(start-.22,1.26,-.099,.32,.42,.046,'#272c32')
    for i in range(9):
        bar(start-.22,.33+i*.05,-.106,.25,.018,.03,'#616364',trim)
    # Granite coping and block joints. The lettering is on the 24 mm plane.
    for lo,hi,front,top in ((-23,-17,0,2.78),(13,19,0,3.0),(28,71,-2,2.74)):
        x,w,d = scale*(lo+hi)/2,scale*(hi-lo),scale*front
        bar(x,top+.012,d-.49,w+.054,.05,1.07,'#48433e')
        for j in range(1,4):
            bar(x,.12+j*(top-.12)/4,d+.006,w,.014,.011,'#81776e',trim)
        for j in range(1,round(w/1.25)):
            bar(x-w/2+j*w/round(w/1.25),top/2+.09,d+.009,.012,top-.18,.011,'#776d62',trim)

    # The crossing is in campusScene.ts. Align the ends and contrasting bands.
    bar(-.12,.123,5.05,8.62,.051,.84,'#424140',walk)
    for i in range(10):
        x = -4.41+i*.91
        walk.face([p(x,.151,5.47),p(x+.43,.151,5.47),p(x+.78,.151,4.63),p(x+.35,.151,4.63)],'#e9aa3c')
    for x in (-4.13,-2.44,-.75,.94,2.63,4.32,6.01,7.7,9.39):
        b = p(x,.096,4.63)
        for low,high,r,col in ((0,.042,.169,'#70726d'),(.042,.625,.115,steel),
                                (.56,.617,.118,'#e0af33'),(.633,.67,.117,'#4d5050'),(.67,.69,.11,steel)):
            facade.rod(b+Z*low,b+Z*high,r,col,sides=12)
    for j in range(22):
        bar(4.96+j*.98,.131,4.93,.97,.074,.265,'#b6b3a7',walk)
    for j in range(5):
        bar(13.75,.112,3.62+j*.071,17.8,.022,.04,'#c5a75f',trim)


def dormitory():
    # Full-height folded aluminium screens wrap the north-west corner.
    w = Elevation('dorm',0,1)
    for left,right in ((0,5.45),(6.57,10.72),(11.9,14.05)):
        mid = (left+right)/2
        width = right-left
        for x in (left+.04,right-.04):
            w.block(x,15.92,.097,21.75,.84,.92,'#858b85')
        for j in range(55):
            z = 5.44+j*.389
            col = '#c7c74b' if j < 9 else '#b2b38a' if j < 26 else '#b8b9ab'
            w.body.box(w.p(mid,z,.68),width,.54,.086,col,w.u,(Z+w.n*.27).normalized())
            w.block(mid,z+.072,width,.044,.031,.95,'#727565',True)
    for i in range(2):
        w.block((5.99,11.33)[i],15.92,1.09,21.34,.59,.61,'#878e8a')
    w.block(12.4,5.06,24.8,.28,1.19,1.16,'#666762')
    # Open colonnade on the dark plinth below the sunshades.
    for i in range(9):
        x = i*2.56+.32
        w.block(x,2.53,.44,4.83,.68,.66,'#777b75')
        if i < 8:
            w.grid(x+1.28,2.48,2.14,4.49,.21,2,2,'#536777')
    w.block(10.56,4.48,20.65,.55,.89,.896,'#93958e')
    north = Elevation('dorm',5,0)
    for i in range(55):
        z = 5.44+i*.389
        north.block(north.w-1.25,z,4.38,.098,.54,.95,
                    '#c7c74b' if i < 9 else '#adb193' if i < 26 else '#adaeaa')


def arts():
    # Raised green calligraphic silhouette on the west face of the arts hall.
    a = Elevation('art',1,0)
    sign = part('art','绿色浮雕','Alloy',pick=True)
    paths = json.loads(Path(__file__).with_name('arts-relief.json').read_text())
    loops = [[Vector((x,-y,0)) for x,y in zip(path[::2],path[1::2])] for path in paths]
    points = []
    for loop in loops:
        edge = [a.p(5.82+(v.x-32)*.085,10.31+(v.y+46)*.074,.152) for v in loop]
        points.extend(edge)
        edge.append(edge[0])
        sign.connect([p-a.n*.16 for p in edge],edge,'#147963')
    for tri in tessellate_polygon(loops):
        sign.face([points[j] for j in tri],'#31ae8c')
    # The gallery grille rises past the eaves; its paired fins shade the glass.
    for i in range(3):
        p = at((825+i*6.6,453))
        for j in (-.061,.061):
            a.metal.box(p+Z*6.03+X*j,.061,.77,4.64,'#aeb3ae')
        for k in range(5):
            a.metal.box(p+Z*(4.3+k*.92),.198,.77,.038,'#dcded6')


def track():
    a = Elevation('gym',0,1)
    a.block(a.w/2,11.86,a.w,.31,.14,.138,'#ead6af')
    a.block(a.w/2,11.65,a.w,.053,.126,.132,'#cfae87')
    for u in (.073,.927):
        x = u*a.w
        # Square terracotta inset, rotated centre and four corner tiles.
        a.body.box(a.p(x,10.92,.24),.87,.104,.87,'#c99977',a.u,(Z+a.u).normalized())
        for s in (-1,1):
            for t in (-1,1):
                a.block(x+.56*s,10.92+.56*t,.21,.20,.074,.239,'#e6c799')
        for s in (-1,1):
            a.block(x+1.54*s,11.45,.28,.89,.086,.096,'#e4ca9d')
        for side in (-1,1):
            for y in (1.93,2.96,3.99):
                a.grid(x+side*2.49,y,.58,.68,.126,1,1,'#87abb5')
    for i in range(8):
        x = a.w*(.135+.73*(i+.5)/8)
        for j in (-1,1):
            a.block(x+1.019*j,6.83,.117,.91,.149,3.596,'#ddc6a0')
            a.block(x+1.025*j,7.55,.091,1.84,.118,3.60,'#cbb08d',True)
            a.block(x,7.41+.989*j,2.19,.14,.208,3.634,'#ead5ae')
        for j in range(10):
            a.block(x-.86+j*.192,7.42,.03,1.85,.068,3.65,'#abada5',True)


def roof_services():
    # Long insulated runs and the short return beside the science plant room
    # in the aerial views. Dimensions and support spacing are approximate.
    for key, point, level, length, skew in (
        ('science', (849,529), 21.38, 8.42, .082),
        ('boxue', (727,198), 21.53, 11.72, .047),
    ):
        run = part(key, '通风管道与支架', 'Alloy', pick=True)
        trim = part(key, '管道折边与风口', 'Alloy', 'near')
        u = (X + Y*skew).normalized()
        v = Z.cross(u)
        p = at(point, level)
        run.box(p + Z*.86, length, 1.17, .94, '#b5b9bc', u)
        for i in range(6):
            c = p + u * ((i/5 - .5)*(length - .62))
            run.box(c + Z*.195, .2, 1.53, .4, '#828689', u)
            trim.box(c + Z*.86, .062, 1.21, .99, '#dadbd5', u)
        end = p + u * (length/2 - .71)
        run.box(end - v*1.04 + Z*.86, 1.44, 1.5, .95, '#afb6ba', u)
        run.box(end - v*1.81 + Z*.88, 1.33, .048, .71, '#454e56', u)
        for i in range(6):
            trim.box(end - v*1.85 + Z*(.57 + i*.12), 1.28, .065, .044, '#b7bfbe', u)
        for i in range(3):
            start = p + u*(length*.5 + .45 + i*.45) + v*.76 + Z*.66
            elbow = start - v*(2.19 + i*.33)
            run.rod(start, elbow, .114, '#939b9d')
            run.rod(elbow, elbow - Z*.66, .118, '#9ba2a0')
            run.rod(start, start - u*(.68 + i*.45), .112, '#8d9699')

    # Raised folded seams sit on the existing clipped metal deck.
    deck = next(m for m in PLAN['masses'] if m['id']=='innovation' and m['style']['roof']=='metalDeck')
    a, b, c, d = [at(p, deck['top']) for p in deck['points']]
    ribs = part('innovation', '金属屋面立缝', 'Alloy', pick=True)
    for j in range(38):
        start, end = a.lerp(b, j/37), d.lerp(c, j/37)
        ribs.box((start + end)*.5 + Z*.05, (end-start).length, .053, .112, '#9ba8b9', (end-start).normalized())


def rooftops():
    roof_services()
    # Approximate runs of plant, aligned to each roof. Keep their grilles
    # out of the overview and the maintenance walk around the dome clear.
    for key, point, level, count, skew in (
        ('boxue', (598,180), 21.56, 4, .047),
        ('boxue', (602,214), 21.56, 3, .047),
        ('boxue', (735,164), 21.53, 4, .047),
        ('art', (895,439), 15.947, 3, .08),
        ('science', (858,573), 19.86, 3, .06),
        ('dorm', (162,505), 28.18, 3, -18.8),
    ):
        rack = part(key, '屋顶设备及底架', 'Alloy', pick=True)
        trim = part(key, '风机与百叶格栅', 'Alloy', 'near')
        u = (X + Y*skew).normalized()
        v = Z.cross(u)
        p = at(point, level)
        for side in (-1, 1):
            rack.box(p + v*(side*.32) + Z*.125, count*1.44+.4, .16, .27, '#929692', u)
        rack.box(p + v*.94 + Z*.14, count*1.44+1.4, .29, .28, '#a7abc0', u)
        for i in range(count):
            c = p + u*((i-(count-1)*.5)*1.44)
            rack.box(c + Z*.83, 1.29, .91, 1.16, '#c3c6c0', u)
            rack.box(c - v*.461 + Z*.87, 1.13, .04, .86, '#414b50', u)
            for j in range(7):
                trim.box(c - v*.501 + Z*(.52+j*.11), 1.14, .056, .03, '#9ea7a9', u)
            rack.rod(c + Z*1.41, c + Z*1.445, .38, '#41484b', sides=16)
            trim.rod(c + Z*1.44, c + Z*1.48, .112, '#bdc1ba')
            for j in range(-3,4):
                trim.box(c + Z*1.46 + v*(.092*j), 2*(.38**2-(.092*j)**2)**.5, .016, .016, '#bbbfb8', u)


def build():
    west()
    street()
    dormitory()
    arts()
    track()
    rooftops()
