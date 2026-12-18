"""Nine silhouettes from the four-view reference sheets, in millimetres."""
from math import sin, cos, pi, sqrt
from forms import Form, mix, TAU

CREAM, SNOW, INK, GOLD = "fff1cf", "fffaf5", "321823", "ffb31e"
RED, JADE, PINK = "ed4930", "158c80", "ff9181"
COATS = {
    "calico": "fff1d2", "tangerine": "ff8227", "scholar": "7cd3fa",
    "mint": "fff8f4", "ruby": "fa513b", "sun": "ffbf21",
    "guardian": "ffe2a8", "lion": "ffda38", "indigo": "ffd3be",
}


def curl(form, c, center, r, side=1, surface=None):
    x, y, z = center
    path = []
    for j in range(21):
        a, d = j*.39, r*(.06 + .044*j)
        px, py = x+side*cos(a)*d, y+sin(a)*d
        path.append((px, py, surface(px,py)+1 if surface else z))
    form.stroke(c, path, r*.14, 5)


def loop(form, c, x, y, z, r, thickness):
    form.stroke(c, [(x+r*cos(i*pi/12), y+r*sin(i*pi/12), z) for i in range(25)], thickness)


def tuft(form, c, base, h, width, lean, depth=0):
    form.lathe(c, base, [
        (-.32*h, 0, 0), (-.19*h, .83*width, .75*width), (.08*h, width, .9*width),
        (.39*h, .8*width, .72*width, .23*lean, depth*.26),
        (.7*h, .43*width, .36*width, lean*.72, depth*.68),
        (.91*h, .16*width, .14*width, lean, depth*.9), (h, 0, 0, lean, depth)
    ], n=12)


def mascot(name):
    fur = COATS[name]
    cat = name in ("calico", "mint")
    girl = name == "indigo"
    quad = name == "guardian"
    lion = name == "lion"
    dragon = name == "tangerine"
    scholar = name == "scholar"
    ruby = name == "ruby"
    sun = name == "sun"
    h = 287 if girl else 278 if quad else 306
    rx, ry, rz = (87, 83, 78) if girl else (110, 100, 102) if quad else (125, 112, 111)
    if lion:
        rx, ry = 119, 97
    parts = []

    def part(suffix, pivot=(0, 0, 0)):
        f = Form(name+"_"+suffix, pivot)
        parts.append(f)
        return f

    body = part("body")
    head = part("head", (0, h-85, 0))
    eyes = part("eyes", (0, h+14, 0))
    # The slightly flattened chin and full cheeks follow a superellipsoid.
    def face(x, dy):
        return rz*max(.01, (1-abs(dy/ry)**2.4) - abs(x/(rx*(1-.12*dy/ry)))**2.4)**(1/2.4)

    def skin(x, y, z):
        shade = "ffe3bd" if ruby else "dd7650" if girl else "a64b32" if dragon else "bb7973"
        blend = max(0, (h-y)/ry)
        if name == "calico":
            return mix("ffb03a", fur, (((x-105)**2 + (y-h-110)**2)**.5 - 83)/14)
        return mix(fur, shade, blend**2*(.94 if ruby else .22))

    head.oval(skin, (0, h, 0), (rx, ry, rz), n=36, m=22, softness=.84, taper=.115)
    if girl:
        outfit(body, head)
    elif quad:
        body.oval(fur, (0, 99, -43), (78, 67, 107), n=18, m=12)
        # Scalloped jade bib with a brass pendant.
        body.lathe(JADE, (0, 154, -13), [(-29,72,85),(-18,94,103),
                   (5,90,96),(24,71,63)], 40, pleats=.067)
        body.oval(GOLD, (0,130,84), (18,19,9))
        body.oval("fff4a5", (0,133,92), (7,8,3))
    else:
        def shading(x, y, z):
            return mix(fur, "71363b", .32*max(0, (y-120)/100)**2 + .18*max(0, 1-y/90))
        body.oval(shading, (0, 120, 0), (92 if lion else 79, 105, 73),
                  n=22, m=14, softness=.93, taper=.15)
        if not ruby and name != "mint":
            body.oval("fff6dd" if scholar or lion else "ffe09a" if name != "mint" else SNOW,
                      (0, 112, 53), (55, 70 if not lion else 45, 31), n=18, m=12)
        if dragon or scholar or sun:
            for y in (87, 113, 139):
                body.stroke("db9e5f" if dragon else "ddc5a3",
                            [(x,y,53+31*sqrt(1-(x/55)**2-((y-112)/70)**2)) for x in range(-46,47,8)], 1.35)
        if name == "calico":
            body.oval("398e62", (0, 149, -70), (85, 61, 50), n=18, m=12, softness=.8)
            for x,y in ((0,150), (52,161), (-52,161),(36,113),(-36,113)):
                body.oval("ffc444", (x,y,-116 + .004*x*x + .005*(y-150)**2), (14,14,6))
        if name in ("calico","lion","scholar","ruby"):
            color = RED if lion or cat else GOLD
            body.lathe(color, (0, 192, 0), [(-12, 67, 64), (8, 75, 68)], 24)
            for j in range(-5,6):
                a = j*.26
                body.oval(GOLD if scholar else color, (68*sin(a),189,64*cos(a)), (10,11,9), n=8, m=5)
            for x in ([-18,18] if cat else [0]):
                body.oval(GOLD,(x,170,74),(21,21,13))
                if scholar:
                    body.oval("215495",(0,170,82),(18,18,9))
                if cat:
                    body.oval(INK,(x,168,87),(4,5,2))
                    body.block(INK,(x,160,86),(2,13,2))
    for s in (-1,1):
        tag = "L" if s < 0 else "R"
        arm = part("arm"+tag, (s*60, 163, 0) if not quad else (s*48, 118, 13))
        leg = part("leg"+tag, (s*40, 69, -98 if quad else 0))
        if girl:
            sleeve(arm, s)
        elif quad:
            arm.oval(fur, (s*50, 68, 33), (35,64,37), (.19,0,-s*.08), softness=.8)
        else:
            reach = 1.04 if ruby or name == "mint" else .22 if dragon or lion else .68
            px, py = 60+51*sin(reach), 163-51*cos(reach)
            arm.oval(fur, (s*px,py,3), (26,63,29), (-.09,0,s*reach), n=14,m=10,softness=.9)
            x, y = 60+96*sin(reach),163-96*cos(reach)
            tip = SNOW if scholar else "ff943f" if sun else "76d9c2" if name == "mint" else fur
            if scholar:
                arm.oval(SNOW,(s*x,y,8),(25,31,27),(0,0,s*reach))
            if not dragon and not lion and not ruby:
                for j in (-1,0,1):
                    arm.oval(tip,(s*(x+6+j*8), y-8+j*6, 19), (9,14,10), (0,0,s*reach), n=9,m=6)
            if name == "mint" or ruby:
                arm.oval(JADE if ruby else tip, (s*(x-16), y+9, 31), (12,11,6))
        for target, x, z in ([(arm,50,36),(leg,48,-101)] if quad else [(leg,30 if girl else 41,0)]):
            color = "30304a" if girl else fur
            w = 19 if girl else 32
            target.lathe(color, (s*x,0,z), [(0,w*.87,w), (4,w,1.14*w), (19,w,w),
                         (45,w*.93,w*.88), (78,1.02*w,1.01*w), (90,0,0)], 14, power_xy=.82)
            if not girl:
                for j in (-1,0,1):
                    target.oval(SNOW if scholar else "81dfca" if name=="mint" else color,
                                (s*x+j*16,11,z+26), (10,11,14), n=8,m=5)
            if name=="calico":
                target.oval("eba837", (s*x,49,28), (14,14,4))
                target.oval(RED, (s*x,49,31), (7,7,3))
            if girl:
                target.oval(color, (s*x,12,z+12),(20,12,27))
                target.lathe("7898bc",(s*x,44,z),[(-4,20,20),(4,21,21)])
        # Iris, rim and catchlights on their own eyelid pivot.
        x = s*(34 if girl else 45)
        z = face(x,14)
        angle = (0, s*.22, 0)
        if dragon:
            eyes.stroke("6d2721", [(x+i, h+23+12*(1-(i/20)**2), face(x+i,23+12*(1-(i/20)**2))+2)
                                     for i in range(-20,21,4)], 4.2)
        else:
            size = 14 if lion else 16 if girl else 20
            eyes.oval(SNOW, (x,h+14,z),(size+3, size+4, 7), angle,n=18,m=10)
            eyes.oval("21536b" if scholar else "177364" if name=="mint" else "753d2c",
                      (x-s*2,h+14,z+4),(size,size+1,7),angle,n=18,m=10)
            eyes.oval(INK, (x-s*2,h+16,z+8),(size*.83,size*.86,6),angle,n=16)
            eyes.oval(SNOW, (x-6,h+23,z+14), (5,5,2),angle)
            eyes.oval(SNOW, (x+5,h+8,z+14), (2,2,1),angle,n=7,m=5)
            if name == "calico":
                eyes.oval(fur,(x,h+29,z+9),(25,13,7),angle)
                eyes.stroke("764126",[(x-s*24,h+19,z+19),(x,h+19,z+16),(x+s*24,h+21,z+8)], 2.7)
            if scholar:
                loop(head, "213367", x, h+9, z+16, 37, 3)
                head.stroke("213367",[(s*81,h+19,z+16),(s*123,h+9,15)],3)
            if ruby or name == "mint":
                for j in range(4):
                    a = pi*j/2
                    eyes.oval(GOLD if ruby else SNOW, (x+4*cos(a),h+16+4*sin(a),z+15),
                              (3,7,2), (0,0,a), n=7,m=5)
            if not cat:
                brow = JADE if ruby or quad else SNOW if scholar else "4e3028" if girl else "ee7023"
                head.stroke(brow, [(x+s*i,h+46+.48*(13-abs(i)),face(x+s*i,46+.48*(13-abs(i)))+1)
                                   for i in (-14,-5,4,12,17)], [1,5,6,5,1])
            else:
                head.oval("e77959",(s*40,h+54,face(40,54)),(7,8,4))
                for i in range(3):
                    head.stroke("b1603e" if name=="calico" else PINK,
                                [(s*78,h-21-i*9,face(78,-21-i*9)+2),
                                 (s*97,h-15-i*12,face(97,-15-i*12)+2)], 2)
        if not dragon and not lion:
            xx = s*(52 if girl else 72)
            head.oval("ef9978" if not scholar else "62b3da", (xx,h-20,face(xx,-20)), (13,7,4), (0,s*.54,.1*s))
        if cat or ruby or lion or quad:
            tilt = s*(25 if not quad else 34)
            tuft(head, "ffac30" if name=="calico" and s>0 else CREAM if ruby or quad else fur,
                 (s*(rx-43),h+64,0), 81 if cat else 49, 39, tilt)
            tuft(head, "66d8bf" if name=="mint" else "ffad90", (s*(rx-41),h+69,29),
                 53 if cat else 28, 21, tilt*.77, -15)
        if scholar or dragon or ruby or sun:
            x = 65*s
            col = GOLD if scholar else "92452c"
            head.stroke(col,[(x,h+79,4),(x+s*6,h+116,1),(x+s*17,h+150,-8),(x+s*19,h+157,-10)],
                        [24,20,16,2],12)
            if not dragon:
                head.stroke(col,[(x+s*7,h+120,0),(x+s*30,h+124,0),(x+s*44,h+142,-5)], [16,14,9],10)
                head.oval(col,(x+s*44,h+142,-5),(9,9,9))
            if not sun:
                for j in range(3):
                    tuft(head,fur,(s*(119-j*4),h-25+j*22,2),30,20,s*22)
    if not girl:
        face_details(name, head, h, rz, face)
        tail = part("tail", (0,75,-124 if quad else -51))
        d = 70 if quad else 0
        path = [(0,75,-50-d), (14,55,-92-d), (37,54,-128-d), (64,66,-147-d),
                (77,88,-153-d), (82,105,-153-d)]
        tail.stroke(JADE if name=="mint" else fur,path,
                    [33,32,24,15,9,0] if dragon or scholar or sun else [12,11,11,10,10,6],10)
        if quad or sun or lion:
            tuft(tail,RED,(82,105,-153-d),47,21,14)
        elif not cat:
            for x,y,z in path[1:4]:
                tuft(tail,"1c7899" if scholar else RED,(x,y+17,z),24,10,7)
        else:
            tail.oval("70d9bb" if name=="mint" else "e3883d",path[-1],(11,13,11))
    return parts


def face_details(name, head, h, r, face):
    if name == "tangerine":
        head.oval("792a1c",(0,h-42,r-14),(88,48,22),n=22)
        head.oval(SNOW,(0,h-44,r-10),(83,42,21),n=24,softness=.85)
        head.oval("f04622",(0,h-18,r),(99,34,33),n=24,softness=.86)
        for s in (-1,1):
            curl(head, "bf3415",(s*61,h-14,r+28),13,s)
        for j in range(6):
            a = .48*j
            tuft(head,RED,(0,h+101*cos(a),-100*sin(a)),37,18,0,-17)
        return
    if name == "lion":
        for i in range(14):
            a = TAU*i/14
            x,y = 113*sin(a), h+106*cos(a)
            head.oval("fa6522",(x,y,-20),(40,39,60),n=14)
            curl(head,"ffe142",(x,y,42),28)
        head.stroke(INK, [(x,h-25+6*cos(x*.08),r+3-x*x*.0036) for x in range(-80,81,5)], 2.4)
        for s in (-1,1):
            tuft(head,SNOW,(s*50,h-27,106),14,7,0)
    elif name == "calico":
        head.oval("ff8e2b",(0,h-35,r),(36,18,10),softness=.75)
        loop(head,"f98a22",0,h-48,r+14,18,4)
    else:
        width = 21 if name=="mint" else 51
        head.oval("52182a",(0,h-40,r-4),(width,27,12),n=20,softness=.84)
        head.oval("ff7874",(0,h-53,r+5),(width*.63,11,4))
        if name!="mint":
            for s in (-1,1):
                head.lathe(SNOW,(s*width*.68,h-21,r+6),[(-12,0,0),(-5,5,4),(4,7,6)],10)
    if name in ("calico","mint"):
        for s in (-1,1):
            head.oval(CREAM if name=="calico" else SNOW,(s*11,h-13,r),(15,12,10))
        if name=="mint":
            tuft(head,"69dbbf",(0,h+131,0),57,22,13)
            curl(head,"37b498",(0,h+139,20),14)
    if name == "scholar":
        head.stroke("213367",[(-10,h+19,r+12),(0,h+21,r+14),(10,h+19,r+12)],3)
        for i in range(3):
            for j in range(-2,3):
                x = j*39
                tuft(head,"6ec5ef",(x,h+40-i*40,-96+.004*x*x),26,18,0,-13)
    if name == "guardian":
        for i in range(12):
            a = TAU*i/12
            head.oval("ff9828",(100*sin(a),h+100*cos(a),-20),(40,51,62),
                      (0,0,-a),softness=.78, taper=-.24)
    if name == "sun":
        for i in range(-3,4):
            tuft(head,"ffce30",(i*31,h+87-i*i*6,-7),106-abs(i)*17,38,19+i*10,-22)
        for s in (-1,1):
            tuft(head,"ffae21",(s*107,h+8,0),51,36,s*40)
    if name in ("ruby","guardian","sun"):
        for s in (-1,1):
            curl(head, GOLD if name=="guardian" else JADE if name=="ruby" else "ef6822",
                 (s*33,h+69,0),19,s,lambda x,y: face(x,y-h))
        if name == "ruby":
            head.oval(GOLD,(0,h+91,57),(17,17,17))
    head.oval("d65939" if name!="scholar" else "4599bc",(0,h-6,r+(10 if name in ("mint", "calico") else 3)),(11,7,7))


def outfit(body, head):
    blue, azure, silk = "19488f","317ec9","94dbf9"
    hair = "321f29"
    body.lathe(blue,(0,0,0),[(50,97,78),(62,106,82),(80,102,82),(129,73,62),
              (177,52,45),(205,58,46),(225,27,29)],48,pleats=.035)
    for y,w,col in [(60,107,azure),(67,107,silk),(78,104,silk),(85,101,azure),(164,62,PINK)]:
        body.lathe(col,(0,y,0),[(-2,w,w*.81),(2,w,w*.81)],48,pleats=.035)
    body.block("3872a5",(0,120,69),(33,94,5),1,(-.36,0,0))
    for i in range(16):
        a = i*pi/8
        body.oval("c8e7ff",(103*cos(a),72,86*sin(a)),(3,4,3),n=7,m=5)
        body.stroke("224679", [(96*cos(a),52,78*sin(a)),(102*cos(a),39,84*sin(a))],[2,4],6)
    for i in range(3):
        body.stroke("deecfd", [(j*5,175+25*(j/9)**2+i*9,61-j*j*.19)
                                for j in range(-9,10)],2.6)
    body.oval(SNOW,(0,164,64),(11,11,5))
    body.stroke("bb3754", [(0,156,65),(0,128,80),(6,107,87)],[3,4,7])
    head.oval(hair,(0,306,-26),(98,94,88),n=22,m=14)
    head.oval(blue,(0,329,-43),(121,107,102),n=28,m=18,softness=.83)
    for s in (-1,1):
        head.stroke(hair,[(0,369,55),(s*30,358,55),(s*61,337,43),(s*84,301,15),
                         (s*81,267,0)], [13,22,21,14,4],12)
        path = [(0,394,45),(s*31,390,41),(s*66,375,35),(s*92,352,26),
                (s*103,325,17),(s*102,291,0),(s*98,266,-11)]
        head.stroke(azure,path,[27,28,27,26,24,20,18],12)
        for offset,col in ((-7,silk),(7,"ec92ae")):
            head.stroke(col,[(x,y+offset,z+25) for x,y,z in path],2.5)
        for x,y,z in path[1:-1]:
            head.oval(SNOW,(x,y,z+27),(3,4,2),n=8,m=5)
        head.lathe(blue,(s*106,240,-36),[(-36,39,32),(-24,36,30),(43,11,12)],12,(0,0,s*.42))
        head.oval("ffbfad",(s*82,274,5),(13,19,14))
        head.oval(SNOW,(s*83,250,15),(8,10,6))
        head.stroke("d4425e",[(s*83,245,15),(s*84,217,15)],[2,5])
    head.oval("ffa08d",(0,278,79),(5,4,4))
    head.stroke("ad4444",[(x,259+.024*x*x,77-.003*x*x) for x in range(-16,17,4)],1.8)


def sleeve(arm,s):
    angle = (0,0,s*.61)
    arm.lathe("254483", (s*71,157,0), [(-46,34,33),(-20,32,30),(20,25,24),(56,17,16)],16,angle)
    for i,col in ((-39,"86cff7"),(-27,"df86ab"),(-15,"86cff7"),(8,"fcadbd")):
        arm.lathe(col,(s*(71-i*.57),157+i*.82,0),[(-3,31-i*.11,31-i*.11),(3,30-i*.11,30-i*.11)],16,angle)
    arm.oval("ffd3be",(s*104,111,0),(12,18,10),angle)
    for j in range(-2,3):
        arm.oval("ffc9ac",(s*(110+j*4),100+j*2,3),(3,9,4),angle,n=7,m=5)
