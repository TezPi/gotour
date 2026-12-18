"""Miniature architecture and travel props. Dimensions in millimetres."""
from math import sin, cos, pi
from forms import Form, mix, TAU

WALL, LIGHT, STONE = "ffe5b4", "fff7dc", "af795c"
OAK, INK, BRASS = "965332", "304054", "ffb631"
WHITE = "ffffff"


def window(body, glass, x, y, z, w, h, side=0, balcony=False):
    def pane(mesh, c, dx, dy, d, a, b, depth):
        loc = (x+side*d, y+dy, z+dx) if side else (x+dx, y+dy, z+d)
        mesh.block(c, loc, (depth,b,a) if side else (a,b,depth))
    pane(body, LIGHT, 0,0,2,w+10,h+10,6)
    pane(glass, WHITE, 0,0,6,w,h,3)
    pane(body, LIGHT, 0,0,8,3,h,3)
    pane(body, LIGHT, 0,-h/2-4,6,w+16,6,15)
    if balcony:
        pane(body, BRASS,0,-h/2+17,16,w+12,4,4)
        for j in (-1,0,1):
            pane(body,INK,j*w*.49,-h/2+7,16,3,19,3)


def doorway(b, t, g, y, z, w=46, h=91):
    b.block(OAK,(0,y+h*.5,z),(w+10,h,12),3)
    b.block("633929",(0,y+h*.46,z+7),(w-5,h*.91,5))
    g.block(WHITE,(0,y+h*.67,z+10),(w-13,h*.38,4))
    b.oval(BRASS,(w*.29,y+h*.38,z+15),(4,4,4),n=7,m=4)
    for s in (-1,1):
        b.lathe(LIGHT,(s*w*.82,y,z+37),[(0,6,6),(h,5,5)],8)
    t.block(WHITE,(0,y+h+7,z+23),(w*2.1,12,61),3, (.22,0,0))
    b.block(LIGHT,(0,y+h-1,z+53),(w*2.1,6,5))


def house():
    b,t,g = [Form("house_"+section) for section in ("body","trim","glass")]
    b.block(STONE,(0,11,0),(250,22,279),6)
    b.block(LIGHT,(0,22,1),(255,9,284),3)
    # Full gable infill including both end walls.
    b.rings([[(x,y,z) for x,y in [(-114,26),(114,26),(114,182),(0,303),(-114,182)]]
             for z in (-125,125)], lambda x,y,z: mix("edbd90", WALL, (190-y)/55))
    for s in (-1,1):
        for x in (-50,49):
            window(b,g,s*114,104,x,49,72,s)
        window(b,g,s*75,105,125,35,56)
        b.block(OAK,(s*108,101,128),(8,149,8))
        # Four overlapping courses with a slight kick at the eaves.
        for row in range(4):
            x = 120-34*row
            t.block(("e6dcde","fff6ed","e3d8d9","fffefd")[row],
                    (s*x,316-x*1.04,0),(58,14,299),3,(0,0,-s*.805))
        for z in (-145,145):
            b.block(LIGHT,(s*66,244,z),(193,11,10),3,(0,0,-s*.805))
        b.block("633f35",(s*133,174,0),(12,9,303),3)
        # Dormer windows facing the street along either roof slope.
        b.block(WALL,(s*81,234,1),(43,48,61),3)
        window(b,g,s*102,233,1,31,29,s)
        t.block("efe5df",(s*82,264,0),(61,10,76),2,(0,0,-s*.23))
        for j in range(3):
            b.oval(("499654","6fb849","31774b")[j],(s*(60+j*17),28,147),
                   (18,18+j*4,20), n=8,m=5)
    t.stroke(WHITE,[(0,319,-151),(0,319,151)],10,10)
    b.block("b76444",(-69,288,-81),(35,103,34),3)
    b.block("753f32",(-69,339,-81),(44,13,44),3)
    b.block(INK,(-69,346,-81),(25,2,25))
    for z in (-126,126):
        b.oval(OAK,(0,225,z),(29,29,6),n=14)
        g.oval(WHITE,(0,225,z*1.045),(22,22,5),n=14)
        b.block(LIGHT,(0,225,z*1.09),(4,45,3))
    doorway(b,t,g,24,125)
    b.block("d39869",(0,15,152),(88,23,59),4)
    b.block("efce9f",(0,6,184),(102,12,19),3)
    return [b,t,g]


def hotel():
    b,t,g = [Form("hotel_"+section) for section in ("body","trim","glass")]
    b.block(STONE,(0,13,0),(594,26,336),8)
    b.block(WALL,(0,209,0),(534,372,274),14)
    for y in (114,209,304,394):
        b.block(LIGHT,(0,y,0),(558,11,297),4)
        for x in (-207,-115,115,207):
            window(b,g,x,y-44,137,46,60,balcony=y>114)
        for s in (-1,1):
            for z in (-69,30):
                window(b,g,s*267,y-44,z,52,57,s)
    # Mansard roof with a curved upper cornice and little attic windows.
    t.lathe("f8f3ee",(0,393,0),[(0,299,167),(16,299,167),(23,285,157),(91,250,124),
                  (104,222,92),(109,0,0)],24,power_xy=.36)
    for s in (-1,1):
        for x in (117,199):
            b.block(WALL,(s*x,432,131),(43,43,49),4)
            window(b,g,s*x,432,155,25,27)
        b.lathe(LIGHT,(s*73,18,152), [(0,13,13),(356,11,11),(380,16,16)],10)
    b.block("f5cb94",(0,236,139),(146,444,80),10)
    for y in (177,272,367):
        window(b,g,0,y,179,67,55,balcony=True)
    doorway(b,t,g,20,180,64,96)
    b.block(LIGHT,(0,10,197),(142,19,74),4)
    b.lathe(LIGHT,(0,451,91),[(0,99,101),(19,105,103),(33,98,96)],20)
    t.lathe(WHITE,(0,481,91),[(0,101,101),(21,94,94),(56,78,78),(74,63,63),
            (89,37,37),(112,14,14),(123,0,0)],20)
    b.oval(BRASS,(0,609,91),(14,17,14))
    b.lathe(BRASS,(0,608,91),[(0,6,6),(62,2,2)],8)
    t.block(WHITE,(25,652,91),(48,28,4))
    return [b,t,g]


def villa():
    b,t,g = [Form("villa_"+section) for section in ("body","trim","glass")]
    for x in (-138,138):
        for z in (-120,120):
            b.lathe(OAK,(x,0,z),[(0,12,12),(198,10,10)],8)
    for j in range(9):
        b.block("bd7946" if j%2 else "e39a5d",(0,32,37*j-131),(334,21,36),3)
    b.block(WALL,(0,109,-31),(275,133,170),7)
    for s in (-1,1):
        window(b,g,s*61,111,54,86,101)
        window(b,g,s*138,112,-26,95,73,s)
        b.block(LIGHT,(s*102,91,137),(93,8,9))
        for j in range(4):
            b.block(LIGHT,(s*(62+j*24),68,137),(6,49,6))
    for i in range(4):
        w,d = 201-i*36, 176-i*38
        t.lathe("fff4e1" if i%2 else "e6e7e5",(0,176+i*35,0),
                [(0,w,d),(13,w,d),(49,w-38,d-42)],16,power_xy=.28)
    b.block(BRASS,(0,329,0),(180,11,32),4)
    return [b,t,g]


def palm():
    f = Form("palm_tree")
    f.stroke("946040",[(0,0,0),(-8,123,0),(-64,321,5),(-103,518,0),(-98,662,0)],[54,47,41,33,24],10)
    for i in range(9):
        a = TAU*i/9
        length = 312+43*sin(3*a)
        arch = 75+45*cos(2*a)
        rows = []
        for j in range(11):
            u = j/10
            w = 65*sin(u*pi)**.7*(1 if j%2 else .73)
            y = 642+arch*sin(pi*u)-88*u*u
            rows.append([(-98+cos(a)*length*u+sin(a)*d,y+h,sin(a)*length*u-cos(a)*d)
                         for d,h in [(0,13), (max(w,3),-8), (0,-3), (-max(w,3),-8)]])
        f.rings(rows,("268045","76b83b","38984b")[i%3])
    for i in range(4):
        f.oval("ae5a25", (-98+48*cos(i*1.57),614,48*sin(i*1.57)), (33,42,33),n=9,m=6)
    return [f]


def parasol():
    f = Form("parasol_canvas")
    f.stroke("a56436",[(0,0,0),(13,450,6)],[12,9])
    for j in range(10):
        rows = []
        for k in range(5):
            u = k/4
            a = TAU*(j+u)/10
            edge = 366-19*sin(pi*u)
            rows.append([(13+d*cos(a),y,6+d*sin(a)) for d,y in
                         ((3,464),(112,451),(196,424),(235,395),(237,edge),(231,edge),
                          (226,388),(188,413),(104,443),(3,455))])
        f.rings(rows, "fb4b36" if j%2 else "fff3de")
    f.oval(BRASS,(13,468,6),(22,19,22))
    f.block("c6864d",(145,34,111),(125,18,252),6)
    f.block("3fc9ed",(145,54,147),(119,24,173),7)
    f.block("38b4d5",(145,92,24),(119,26,120),7,(.75,0,0))
    for x in (99,191):
        for z in (3,202):
            f.block(OAK,(x,15,z),(16,30,16))
    return [f]


def airliner():
    f = Form("jet_body")
    # Streamlined fuselage along X, dolphin nose, raised tail cone.
    def fuselage_row(x,y,r):
        return [(x,y+r*cos(a*pi/12),r*sin(a*pi/12)) for a in range(24 if r else 1)]
    f.rings([fuselage_row(*p) for p in [(-366,43,0),(-349,43,16),(-290,35,32),(-186,10,65),
             (-125,0,77),(141,0,78),(223,-3,75),(264,-7,66),(304,-18,46),(332,-22,25),(343,-23,0)]],
             lambda x,y,z: mix("126396","fffdfa",(y+37)/9) if x>-211 else mix("007888","28c9ce",(y+25)/90))
    f.oval("123d5d",(287,19,0),(19,11,41),(0,0,-.54),softness=.62)
    for s in (-1,1):
        for x in range(-149,209,34):
            f.oval(INK,(x,17,s*76),(9,12,4),n=9,m=6,softness=.77)
        f.oval("123d5d",(263,21,s*39),(40,18,25),(0,s*.38,-.39),softness=.6)
        for tail in (False,True):
            rows = []
            for span, dx, chord, up in ((37,0,164,0),(157,-45,131,8),(369,-158,48,37),(391,-179,28,74)):
                k = .43 if tail else 1
                x,z,y = (dx*k-269 if tail else dx, s*span*k, up*k+(41 if tail else -27))
                rows.append([(x+chord*k*cos(a*pi/6)*.55,y+sin(a*pi/6)*k*(12-span*.021),z) for a in range(12)])
            f.rings(rows, lambda x,y,z: mix("ecf0ee","f75a22",(abs(z)-342)/28))
        # Turbine nacelles, dark fan inlets and gear.
        f.lathe("2099c2",(17,-59,s*150),[(-69,31,32),(-34,42,42),(43,44,44),(55,39,39)],16,(0,0,-pi/2))
        for x,r,col in ((70,39,"e6edf1"),(75,32,INK),(78,11,"bbc9d9")):
            f.oval(col,(x,-59,s*150),(5,r,r))
        f.oval("ff5953" if s>0 else "29eea3",(-176,48,s*389),(12,8,6))
        for x in (-91,211):
            z = s*(43 if x<0 else 10)
            f.stroke("b3b9c1",[(x,-67,z),(x,-113,z)],5)
            f.oval(INK,(x,-112,z),(14,14,9))
    f.rings([[(x,y,z) for x,y in [(-327,33),(-363,192),(-316,188),(-211,36)]]
             for z in (-9,9)],"00939e")
    for s in (-1,1):
        f.oval("fff5c5",(-308,136,s*10),(16,28,4),(0,0,.45))
    return [f]


def scenery():
    for factory in (house,hotel,villa,palm,parasol,airliner):
        parts = factory()
        for f in parts:
            f.vertices = [(x*.001,y*.001,z*.001) for x,y,z in f.vertices]
        yield factory.__name__, parts
