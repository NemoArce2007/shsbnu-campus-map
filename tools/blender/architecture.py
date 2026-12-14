"""Build the campus facades from window schedules, not images of windows."""
from collections import defaultdict
from math import cos, exp, sin
from random import Random

from mathutils import Vector
from mathutils.geometry import tessellate_polygon

from materials import classroom_uv, pane_uv
from geometry import PLAN, PROXIES, X, Y, Z, at, part

RNG = Random(1953)
OPENINGS = defaultdict(list)


def edges(points):
    return zip(points, points[1:]+points[:1])


def build_shell(mass):
    key, style = mass['id'], mass['style']
    bottom, top = mass['bottom'], mass['top']
    ring = mass['points']
    points = [at(p) for p in ring]
    roof, wall = style['roof'], style['wall']
    tile = 'Roofing' if roof in ('grayRoof','greenMembrane','roofMembrane','metalDeck','silverRoof','foliageRoof') else 'Stone'
    cap = part(key, '屋面', tile, pick=True)
    top_ring = [p+Z*top for p in points]
    # Blender tessellates the actual, sometimes concave, perimeter.
    for triangle in tessellate_polygon([points]):
        a,b,c = [top_ring[i] for i in triangle]
        if (b-a).cross(c-a).z < 0:
            b,c = c,b
        cap.face([a,b,c],roof)
        PROXIES.append([a,b,c])
    if bottom > 0.2:
        for triangle in tessellate_polygon([points]):
            cap.face([points[i]+Z*bottom for i in triangle],wall,shades=[.66]*3)

    outward = 1 if sum(a.cross(b).z for a,b in edges(points)) > 0 else -1
    surface = 'Masonry' if wall.endswith('Brick') else 'Cladding'
    if wall in ('granite','redGranite','polishedStone','cement'):
        surface = 'Stone'
    if key == 'gate' and wall == 'polishedStone':
        surface = 'Polished'
    face = part(key, '外墙', surface, pick=True)
    for start, end in edges(ring):
        a, b = at(start), at(end)
        u = (b-a).normalized()
        length = (b-a).length
        n = u.cross(Z) * outward
        PROXIES.append([a+bottom*Z, b+bottom*Z, b+top*Z, a+top*Z])
        openings = OPENINGS[key,tuple(start),tuple(end)]
        cuts = []
        for window in openings:
            if window['offset'] or key in ('gate','canteen') or 'cut' in window:
                continue
            x = window['u'] * length
            w, h = window['width']/2 + .075, window['height']/2 + .075
            left, right = x-w, x+w
            low, high = window['y']-h, window['y']+h
            if left < 0 or right > length or low < bottom or high > top:
                continue
            if any(x0 < right and left < x1 and y0 < high and low < y1 for x0,x1,y0,y1 in cuts):
                continue
            window['cut'] = True
            cuts.append((left,right,low,high))
        # Split along the vertical limits of actual openings. There is no wall
        # or opaque black rectangle behind a pane in these bays.
        # Bake short-range occlusion into masonry vertices. Extend each
        # sill's shadow just into the spandrel and leave the mortar UV continuous.
        def tone(x,z,nearby):
            corner = min(x, length-x)
            value = 1 - .29*exp(-z*.83) - .18*exp(-(top-z)*2.3) - .06*exp(-corner*1.7)
            value += .054*sin(x*.93+a.x)*cos(.68*z) + .047*cos(x*3.13+b.y)
            for l,r,low,high in nearby:
                dx, dz = max(0, l-x, x-r), max(0, low-z, z-high)
                if dx < .21 and dz < .29:
                    value *= 1-(.33 if z <= low else .12)*(1-dx/.21)*(1-dz/.29)
            return value

        def patch(left, right, low, high, nearby):
            if right-left < .0005 or high-low < .0005:
                return
            corners = [(left,low),(right,low),(right,high),(left,high)][::outward]
            uv = [(x/face.tile[0], z/face.tile[1]) for x,z in corners]
            shades = [tone(x,z,nearby) for x,z in corners]
            face.face([a+x*u+z*Z for x,z in corners],wall,uv,shades)
        stops = {bottom,top,*(v for c in cuts for v in c[2:])}
        if top-bottom > 3:
            stops.update((bottom+1.05,top-.64))
        for _,_,sill,_ in cuts:
            if sill > bottom+.29:
                stops.add(sill-.29)
        stops = sorted(stops)
        for low,high in zip(stops,stops[1:]):
            nearby = [c for c in cuts if c[2] <= high+.29 and c[3] >= low-.29]
            spans = sorted((l,r) for l,r,y1,y2 in nearby if y2 > low and y1 < high)
            cursor = 0
            for x1,x2 in spans+[(length,length)]:
                xs = {cursor,x1}
                if x1-cursor > .51:
                    xs.update((cursor+.21,x1-.21))
                    xs.update(v for c in nearby for v in c[:2] if cursor < v < x1)
                    # Do not interpolate the shadow of a sill across the
                    # entire brick pier to the next classroom window.
                    if key == 'boxue':
                        for left,right,_,_ in nearby:
                            xs.update(v for v in (left-.21,right+.21) if cursor < v < x1)
                xs = sorted(xs)
                for l,r in zip(xs,xs[1:]):
                    patch(l,r,low,high,nearby)
                cursor = x2
        if bottom < .1 and length > 8 and top > 8 and key not in ('art','gym','dorm','staff'):
            drain = part(key, '雨水管与管箍', 'Alloy', 'near')
            for x in ([.42, length-.42] if length > 28 else [.35]):
                pipe = a + u*x + n*.175
                drain.rod(pipe+.34*Z,pipe+(top+.05)*Z,.058,'anodized',sides=7)
                for i in range(1, int(top/2.85)+1):
                    p = pipe+Z*(2.85*i-.3)
                    drain.box(p,.146,.154,.047,'charcoal',u)


def classroom_pair(center):
    # Stable per opening, independent of creation order and of the campus RNG.
    rng = Random(':'.join(str(round(v*100)) for v in center))
    base = rng.choice((0,0,1,1,1,2))
    t = rng.random()
    if t < .24:
        pair = (base, rng.randrange(3))
    elif t < .52:
        pair = (rng.randrange(2), 3)
    elif t < .78:
        pair = (base, rng.randrange(4,12))
    elif t < .94:
        pair = (base, rng.randrange(12,16))
    else:
        curtain = rng.choice((5,6,8,9,14))
        pair = (curtain, curtain)
    return pair if rng.random() < .5 else pair[::-1]


def window(w):
    key, wall = w['id'], w['wall']
    a, b = at(wall['start']), at(wall['end'])
    n = Vector((wall['outward']['x'], -wall['outward']['z'], 0))
    u = Z.cross(n)
    center = a.lerp(b,w['u']) + w['y']*Z
    cut = w.get('cut',False)
    door = w['offset']==.14
    depth = -.169 if cut else .188 + w['offset']
    frame = part(key,'窗套与门框',pick=True)
    details = part(key,'窗扇、滴水线与百叶','Alloy','near')
    style, width, height = w['options'], w['width'], w['height']
    half, high = width*.5, height*.5
    mat = style.get('frame','darkFrame')
    pane = style.get('glass','glassBlue')
    count = style.get('panes',2)
    classroom = key == 'boxue' and not w['offset'] and count == 2 and pane == 'glassReflect'
    if classroom:
        glass = part(key,'教室玻璃','BoxueGlazing',pick=True)
        treatments = classroom_pair(center)
        pane = '#eff1f4'
    else:
        glass = part(key,'玻璃','Glazing',pick=True)

    def p(x,y,d):
        return center+u*x+y*Z+n*d

    def loop(x,y,d):
        return [p(-x,-y,d),p(x,-y,d),p(x,y,d),p(-x,y,d),p(-x,-y,d)]

    outside = loop(half+.078,high+.078,.012 if cut else depth+.043)
    inner = loop(half+.045,high+.045,depth+.039)
    throat = loop(half,high,depth+.039)
    if cut:
        frame.connect(outside,inner,'granite',(.88,.88,.34,.34))
    else:
        frame.connect(loop(half+.078, high+.078, depth-.16),outside,mat)
        frame.connect(outside,inner,mat)
    frame.connect(inner,throat,mat)
    frame.connect(throat,loop(half,high,depth-.005),'charcoal')
    # Different glass tints by room. UVs repeat only within individual panes.
    light = RNG.uniform(.68,1.16) * (.75 if door else 1)
    # Preserve the campus random sequence even when a room has its own pair.
    room = RNG.randrange(2 if door or pane == 'glassDark' else 8)
    if room >= 4 and RNG.random() < .35:
        room -= 4
    for i in range(count):
        l,r = -half+i*width/count, -half+(i+1)*width/count
        slot = room if room >= 4 or RNG.random() > .35 else RNG.randrange(3)
        pane_light = light * (.62 + .79*RNG.random())
        uv = classroom_uv(treatments[i]) if classroom else pane_uv(slot)
        if i == count-1 and count > 1:
            uv = [uv[j] for j in (1,0,3,2)]
        glass.face([p(l,-high,depth),p(r,-high,depth),p(r,high,depth),p(l,high,depth)],
                   pane,uv,
                   [pane_light*.89, pane_light*.89, pane_light, pane_light])
        if i:
            frame.face([p(l-.03,-high,depth+.031),p(l+.03,-high,depth+.031),
                        p(l+.03,high,depth+.031),p(l-.03,high,depth+.031)],mat)
            details.box(p(l,0,depth+.045),.048,.032,height,mat,u)
    if style.get('transom'):
        details.box(p(0,.23*height,depth+.047),width,.047,.053,mat,u)
    if door:
        # Pairs of pull handles, short return brackets and stainless kick plates.
        for i in range(count):
            x = -half+(i+.5)*width/count
            latch = x+(width/(2*count)-.133)*(1 if i%2==0 else -1)
            for z in (.76,1.41):
                details.rod(p(latch,z-high,depth+.02),p(latch,z-high,depth+.132),.021,'#938e83')
            details.rod(p(latch,.67-high,depth+.132),p(latch,1.50-high,depth+.132),.028,'#ece9d9')
            details.box(p(x,.09-high,depth+.041),width/count-.064,.029,.146,'#9e9a90',u)
            for z in (.31,height-.73):
                hinge = x*2-latch
                details.box(p(hinge,z-high,depth+.037),.15,.026,.09,'#c8c5ba',u)
        details.box(p(0,-high-.062,depth*.56),width+.306,depth+.132,.101,'#9e9788',u)
        if key == 'boxue' and width>5 and n.y < -.9:
            # Garden entrance in the ground-level panorama, viewed from outside.
            # Two partly open leaves in front of the darker inner doors.
            for side in (-1,1):
                pivot = p(half*side,-high+.025,depth+.048)
                toward = (-u*side*.31 + n*.95).normalized()
                middle = pivot + toward*.652 + Z*1.08
                for offset in (-.65,.65):
                    frame.box(middle+toward*offset,.058,.058,2.18,'#aa9e83',toward)
                for y in (-1.02,1.03):
                    frame.box(middle+Z*y,1.31,.071,.102,'#c5b89d',toward)
                handle = middle+toward*.53+n*.11
                details.rod(handle-.38*Z,handle+.38*Z,.031,'#d9cdae')
                for y in (-.30,.30):
                    details.rod(handle+y*Z,handle+y*Z-n*.11,.022,'#d9cdae')
                leaf = part(key,'南门玻璃','DoorGlass','near')
                leaf.face([middle+toward*x+Z*y for x,y in ((-.64,-1),(.64,-1),(.64,1),(-.64,1))],'#688884')
    if not door and width < 6:
        edge = .025 if cut else depth + .02
        if classroom:
            details.box(p(0,-high-.064,edge),width+.24,.34,.096,'#aba495',u)
        else:
            details.box(p(0,-high-.064,edge),width+.24,.254,.079,'cement',u)
        drip = edge + (.156 if classroom else .092)
        details.box(p(0,-high-.117 if classroom else -high-.106,drip),width+.20,.026,.014,'graphite',u)
    if style.get('louvers'):
        for i in range(4):
            details.box(p(0, high-.054-i*.112, .108),width+.08,.176,.05,'#d1cec5',u)
        for side in (-1,1):
            details.box(p(side*(half-.055),high-.216,.112),.035,.127,.487,'anodized',u)


def build():
    for w in PLAN['windows']:
        wall = w['wall']
        OPENINGS[w['id'],tuple(wall['start']),tuple(wall['end'])].append(w)
    for m in PLAN['masses']:
        build_shell(m)
    for w in PLAN['windows']:
        window(w)
    for b in PLAN['boxes']:
        c, yaw, key = b['center'], b['yaw'], b['id']
        pos = Vector((c['x'],-c['z'],c['y']))
        label = '栏杆' if key == 'fence' else '构架、台阶与遮阳'
        trim = part(key,label,layer='near' if b['detail'] else 'base',pick=False)
        trim.box(pos,b['width'],b['depth'],b['height'],b['key'],X*cos(yaw)+Y*sin(yaw))
    print('Inset windows:', sum(bool(w.get('cut')) for w in PLAN['windows']))
