"""Curved garden structures, raised metal seams and the sliding observatory shutter."""
from math import cos, sin, sqrt, pi, tau
from mathutils import Vector
from geometry import PLAN, X, Y, Z, at, part


def pavilion():
    x, south, turn = PLAN['pavilion']
    origin = Vector((x,-south,0))
    # The entrance and inscribed panel face 博学楼. Local +X is west here.
    def radial(a):
        return X*sin(a+turn) - Y*cos(a+turn)

    def p(a,r,h):
        return origin + radial(a)*r + Z*h

    def lathe(mesh, profile, color, start=0, span=tau, count=72):
        rings = [[p(start+span*i/count,r,h) for i in range(count+1)] for r,h in profile]
        for low, high in zip(rings,rings[1:]):
            mesh.connect(low,high,color)

    frame = part('pavilion','朱柱与台明',pick=True)
    bands = part('pavilion','彩绘额枋与楣子',pick=True)
    bench = part('pavilion','弧形坐凳',pick=True)
    ornament = part('pavilion','雀替与彩绘','Paint','near')
    roof = part('pavilion','攒尖瓦顶',pick=True)
    tiles = part('pavilion','筒瓦与瓦当','Paint','near')
    gold, red, green, blue = '#e5b458','#972f23','#246958','#20396c'
    lathe(frame,[(2.14,.09),(2.14,.48),(2.163,.49),(2.163,.535),(.002,.535)],'#d3cdc2')
    for r,h in [(2.76,.256),(2.45,.397)]:
        lathe(frame,[(r,h-.152),(r,h-.046),(r+.015,h-.04),(r+.015,h),(r-.34,h)],'#dfd6c8',-.40,.80,18)
        for a in [-.4,.4]:
            frame.face([p(a,r,h-.15),p(a,r,h),p(a,r-.34,h),p(a,r-.34,h-.15)],'granite')
    step = tau/6
    for i in range(6):
        a, left = i*step, (i-.5)*step
        axis = radial(a+pi/2)
        def bay(dx, depth, h):
            return p(a,depth,h)+axis*dx
        foot = p(left,1.70,0)
        frame.rod(foot+Z*.53,foot+Z*3.45,.158,red,.146,24)
        for h, ht, r, r2, tint in [
            (.537,.042,.203,.214,'granite'),(.579,.049,.214,.196,'cement'),
            (.628,.071,.196,.156,'granite'),(2.65,.51,.159,.158,'#b84b21'),
            (2.71,.135,.162,.162,green),(3.16,.19,.161,.161,'#a84229')]:
            frame.rod(foot+Z*h,foot+Z*(h+ht),r,tint,r2,20)
        for h in [2.65,2.703,2.854,3.163,3.24,3.34]:
            ornament.rod(foot+Z*h,foot+Z*(h+.019),.166,gold,sides=20)
        for k in range(12):
            b = k*tau/12
            for y in (2.677,3.206):
                ornament.box(foot+radial(b)*.168+Z*y,.047,.015,.032,gold,radial(b+pi/2))
            ornament.box(foot+radial(b)*.166+Z*2.775,.035,.011,.069,'#ebe3cf',radial(b+pi/2))
        if i in (0,1):
            # The two dark, curved inscription panels are legible in outline only.
            for j in range(12):
                aa = turn-.90+j*.15
                b = foot+Vector((sin(aa),-cos(aa),0))*.176
                c = foot+Vector((sin(aa+.15),-cos(aa+.15),0))*.176
                frame.face([b+Z*.99,c+Z*.99,c+Z*2.594,b+Z*2.594],'#2f2427')
        if i:
            lathe(bench,[(1.44,.91),(1.90,.91),(1.90,1.002),(1.44,1.002),(1.44,.91)],red,left,step,14)
            lathe(bench,[(1.89,1.51),(2,1.51),(2,1.572),(1.89,1.572),(1.89,1.51)],'#b74b2f',left,step,14)
            for j in range(10):
                b = left+(j+.5)*step/10
                path = [p(b,r,z) for r,z in [(1.83,.96),(1.83,1.17),(1.86,1.30),(1.945,1.54)]]
                for c,d in zip(path,path[1:]):
                    bench.rod(c,d,.03,'#af4029',sides=5)
                if j in [0,5,9]:
                    bench.rod(p(b,1.79,.51),p(b,1.7,.92),.063,red)
        bands.box(bay(0,1.473,3.02),1.68,.221,.624,blue,axis)
        for y in (2.70,3.33):
            bands.box(bay(0,1.48,y),1.69,.241,.038,gold,axis)
        if i:
            for j in (-1,1):
                ornament.box(bay(.635*j,1.606,3.022),.22,.04,.506,green,axis)
                for k in range(6):
                    ornament.box(bay(.635*j,1.638,2.82+k*.078),.044,.023,.045,gold,axis)
            # Nested lozenges on the non-inscribed sides.
            for size,mat in [(.61,'#348899'),(.535,'#dd8443'),(.475,'#e6cf98'),(.404,blue)]:
                d = 1.66-size*.1
                ornament.face([bay(0,d,3.02-size*.415),bay(size,d,3.02),
                               bay(0,d,3.02+size*.415),bay(-size,d,3.02)], mat)
        for h in (2.405,2.64):
            bands.box(bay(0,1.49,h),1.659,.088,.048,green,axis)
        for j in range(-3,4):
            x = j*.207
            bands.box(bay(x,1.507,2.52),.032,.072,.232,green,axis)
            ornament.box(bay(x+.045,1.51,2.502),.094,.035,.021,gold,axis)
            ornament.box(bay(x+.09,1.51,2.552),.021,.035,.109,gold,axis)
    lathe(bands,[(.002,3.32),(1.59,3.32),(1.62,3.35),(1.91,3.35),(1.94,3.39)],'#657c95')
    lathe(bands,[(.05,3.308),(.59,3.308),(.6,3.32)],blue)
    for r in [.15,.53,.92,1.43,1.89]:
        lathe(ornament,[(r,3.308),(r+.024,3.307)],gold)
    lathe(roof,[(.002,3.4),(2.50,3.4),(2.66,3.465),(2.68,3.523)],'#64262a')
    profile = [(2.68,3.523),(2.34,3.546),(1.9,3.603),(1.5,3.688),(1.13,3.802),(.82,3.92),(.51,4.07),(.23,4.27)]
    lathe(roof,profile,'#8b352d',count=96)
    for j in range(48):
        a = tau*j/48
        # Swept half-round caps, checked eave ends, and two stepped rafter tails.
        rings = []
        tangent = radial(a+pi/2)
        for r,h in profile:
            s = .064*min(1,r/1.18)
            rings.append([p(a,r,h+.005+s*sin(k*pi/6))+tangent*(s*cos(k*pi/6)) for k in range(7)])
        for lo,hi in zip(rings,rings[1:]):
            roof.connect(hi,lo,('#a34837','#b85b42','#9d3c30')[j%3])
        tiles.rod(p(a,2.63,3.53),p(a,2.717,3.53),.066,'#aa503d',sides=12)
        tiles.rod(p(a,2.716,3.53),p(a,2.729,3.53),.041,'#77362f')
        for r,h in [(2.27,3.337),(2.42,3.406)]:
            tiles.box(p(a,r-.18,h),.083,.408,.08,'#88322a',tangent)
            tiles.box(p(a,r+.03,h),.069,.02,.067,gold,tangent)
            tiles.box(p(a,r+.042,h),.045,.01,.044,blue,tangent)
    lathe(roof,[(.275,4.18),(.264,4.31),(.191,4.35),(.116,4.409),(.165,4.50),
                (.188,4.598),(.156,4.701),(.089,4.76),(.002,4.79)],'#a54b34',count=32)


def bridge():
    a,b = map(at, PLAN['bridge'])
    axis,span = (b-a).normalized(), (b-a).length
    side = Z.cross(axis)
    main = part('bridge','拱券与石栏',pick=True)
    detail = part('bridge','压顶和栏板','Paint','near')
    def p(t,w,h):
        return a.lerp(b,t)+side*w+Z*(h+2.2*t*(1-t))
    def sweep(y1,y2,center,depth,color):
        for j in range(36):
            def profile(t):
                return [p(t,center+d*depth,h) for d,h in [(-.5,y1),(.5,y1),(.5,y2),(-.5,y2),(-.5,y1)]]
            lo,hi = profile(j/36),profile((j+1)/36)
            main.connect(lo,hi,color)
            if j==0:
                main.face(lo[:4][::-1],color)
            if j==35:
                main.face(hi[:4],color)
    stone = '#e2ded1'
    sweep(-.104,.162,0,2.045,'#b3a997')
    sweep(.161,.176,0,1.513,'#ab4036')
    for t in [.038, .962]:
        main.box(p(t,0,-.146),.49,2.033,.34,'#b3a997',axis)
    for sign in [1,-1]:
        d=sign*.887
        sweep(.08,.254,d,.299,stone)
        sweep(.255,.305,d,.25,'#c4bcad')
        sweep(.69,.77,d,.176,stone)
        sweep(.77,.81,d,.223,'#f2eee3')
        for i in range(17):
            t=i/16
            if i%4==0:
                main.box(p(t,d,.578),.197,.197,.794,stone,axis)
                for w,h,y in [(.263,.138,.332),(.247,.061,.862),(.286,.052,.907),(.173,.052,.961)]:
                    main.box(p(t,d,y),w,w,h,stone,axis)
                for radius,top,h,y in [(.063,.101,.058,.987),(.101,.079,.055,1.045),(.079,.029,.039,1.10)]:
                    detail.rod(p(t,d,y),p(t,d,y+h),radius,stone,top,12)
            else:
                main.box(p(t,d,.49),.088,.097,.432,stone,axis)
                for h in [.327,.659]:
                    detail.box(p(t,d,h),.131,.135,.069,'#dad2c0',axis)
            if i<16:
                for h in [.392,.604]:
                    detail.rod(p(t,d,h),p(t+1/16,d,h),.017,'#ccc4b3',sides=5)
        for i in range(19):
            detail.box(p((i+.5)/19,sign*.741,.183),span/19*.88,.026,.011,'#d5b290',axis)


def observatory():
    center = at(PLAN['observatory'],21.74)
    axis = X*cos(-.4)+Y*sin(-.4)
    across = Z.cross(axis)
    dome = part('observatory','铝合金球幕','Alloy',pick=True)
    detail = part('observatory','滑轨与板缝','Alloy','near')
    for r,z,h,tint in [(3.941,-1.10,.96,'silverRoof'),(3.98,-.16,.183,'flashing'),(3.68,.02,.169,'charcoal')]:
        dome.rod(center+Z*z,center+Z*(z+h),r,tint,sides=64)
    radius=3.59
    for i in range(32):
        def section(t,r):
            d = axis*cos(t)+across*sin(t)
            return [center+r*(d*cos(j*pi/32)+Z*sin(j*pi/32)) for j in range(17)]
        a=tau*i/32
        dome.connect(section(a,radius),section(a+tau/32,radius),['#f4f5f2','#eaeeee','#f0f3f1'][i%3])
        detail.connect(section(a-.0026,3.599),section(a+.0026,3.599),'#a9b5b8')
        detail.box(center+3.943*(axis*cos(a)+across*sin(a))-Z*.631,.052,.085,.784,'flashing',axis*cos(a)+across*sin(a))
    def arch(offset,r):
        return [center+across*offset+r*(axis*cos(pi*j/44)+Z*sin(pi*j/44)) for j in range(45)]
    dome.connect(arch(.52,3.642),arch(-.52,3.642),'#d6dedf')
    for side in [-1,1]:
        dome.connect(arch(side*.52,3.534),arch(side*.52,3.64),'charcoal')
        for offset,r,bar,tint in [(.55,3.60,.052,'anodized'),(.618,3.554,.018,'charcoal')]:
            track = arch(side*offset,r)
            for a,b in zip(track,track[1:]):
                detail.rod(a,b,bar,tint,sides=6)
        for end in [-1,1]:
            detail.box(center+across*(side*.608)+axis*end*3.64+Z*.32,.25,.206,.56,'flashing',axis)


def gym_roof():
    nw,sw,se,ne = [at(p) for p in PLAN['gym']]
    surface = part('gym','弧形金属屋盖', 'Roofing',pick=True)
    rim = part('gym','檐口与泛水', 'Alloy',pick=True)
    ribs = part('gym','直立锁边与檐沟', 'Alloy','near')
    along = (sw-nw).normalized()
    width = (ne-nw).length
    depth = (sw-nw).length
    def p(u,v):
        return nw.lerp(ne,u).lerp(sw.lerp(se,u),v)+Z*(13.2+6.76*u*(1-u))
    for i in range(40):
        l,r = i/40,(i+1)/40
        uv = [(t*width/4.8,v*depth/5.6) for t,v in [(l,1),(r,1),(r,0),(l,0)]]
        surface.face([p(l,1),p(r,1),p(r,0),p(l,0)],'silverRoof',uv)
        for v in (0,1):
            a,b=p(l,v),p(r,v)
            rim.face([a,b,Vector((b.x,b.y,12.93)),Vector((a.x,a.y,12.93))],'metalDeck')
            rim.rod(a,b,.073,'flashing')
        ribs.box(p(l,.5)+Z*.028,depth,.064,.091,'#afbabd',along)
    for u in (0,1):
        rim.box(p(u,.5),depth+.035,.284,.22,'#a1aaab',along)
        ribs.box(p(u,.5)+Z*.11,depth+.045,.31,.034,'#f3f2e9',along)


def roof_trim():
    # Match the roof steps in the survey rather than adding imaginary floors.
    for mass in PLAN['masses']:
        key,top = mass['id'],mass['top']
        ring = [at(p,top) for p in mass['points']]
        if key=='gate':
            trim=part('gate','磨光石压顶','Alloy',pick=True)
            if top>2.3 and mass['style']['roof']=='polishedStone':
                for a,b in zip(ring,ring[1:]+ring[:1]):
                    axis=(b-a).normalized()
                    trim.box((a+b)*.5+Z*.008,(b-a).length+.032,.052,.048,'#564e50',axis)
                    if (b-a).length>7:
                        for i in range(1,7):
                            trim.box(a.lerp(b,i/7)-Z*1.324,.018,.008,2.59,'#2c2a30',axis)
            continue
        if mass['bottom']<8 or len(ring)>12 or key=='art':
            continue
        trim=part(key,'屋顶收边与通风格栅','Alloy','near')
        for a,b in zip(ring,ring[1:]+ring[:1]):
            u = (b-a).normalized()
            length = (a-b).length
            trim.box((a+b)/2+Z*.022,length+.05,.138,.073,'flashing',u)
            if top-mass['bottom'] > .73 and length>4.5:
                for i in range(int(length/3.8)):
                    p = a.lerp(b, (i+.5)/int(length/3.8))-Z*.42
                    trim.box(p,1.42,.15,.51,'charcoal',u)
                    for j in range(-2,3):
                        trim.box(p+Z*(j*.092),1.41,.206,.037,'steelLouver',u)
    # Narrow hipped tiled roof of the garden gallery.
    a,b,c,d = map(at,PLAN['veranda'])
    trim = part('garden-veranda','灰瓦与正脊','Paint','near')
    direction=(b-a).normalized()
    start, end = (a+d)/2, (b+c)/2
    ridge_a, ridge_b = start+direction*1.31+Z*3.375, end-direction*1.31+Z*3.375
    trim.rod(ridge_a,ridge_b,.093,'charcoal')
    for corner,tip in [(a,ridge_a),(d,ridge_a),(b,ridge_b),(c,ridge_b)]:
        trim.rod(corner+Z*2.797,tip,.063,'charcoal')
    for j in range(33):
        u=(j+.5)/33
        for edge in (a.lerp(b,u),d.lerp(c,u)):
            v=min(1,max(0,(u*(end-start).length-1.31)/((end-start).length-2.62)))
            trim.rod(edge+Z*2.814,ridge_a.lerp(ridge_b,v),.042,'#606a71',sides=5)


def build():
    pavilion()
    bridge()
    gym_roof()
    observatory()
    roof_trim()
