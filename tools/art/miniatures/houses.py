"""Twenty street miniatures. Y is up, +Z faces the lot label, dimensions in mm."""
from math import atan2, cos, hypot, pi, sin
from forms import Form, TAU
from scenery import window, doorway, LIGHT, OAK, INK, BRASS, WHITE

NAMES = ("chalet", "terrace", "mansard", "windmill", "machiya",
         "tudor", "cycladic", "deco", "cottage", "barn",
         "pavilion", "orangery", "keep", "stilts", "aframe",
         "canal", "beacon", "portico", "lodge", "turret")
WOOD, SLATE, STONE, IVORY = "633b2b", "465265", "afa69b", "fff6e1"


def make(index, name):
    b, t, g = [Form(f"home{index:02d}_{layer}") for layer in ("body", "trim", "glass")]

    def wall(c, base, height, w=218, d=214, x=0, z=0, bevel=4):
        b.block(c, (x,base+height/2,z), (w,height,d), bevel)

    def beam(c, x, y, u, v, z, width=8):
        b.block(c, ((x+u)/2,(y+v)/2,z),(hypot(u-x,v-y),width,7),0,(0,0,atan2(v-y,u-x)))

    def hip(y, h, w=264, d=260, ridge=84, top=18, x=0, z=0):
        def ring(a, p, q):
            return [(x+k*p/2,y+a,z+l*q/2) for k,l in ((-1,-1),(1,-1),(1,1),(-1,1))]
        t.rings([ring(0,w,d),ring(10,w,d),ring(h,ridge,top)], WHITE)
        b.block(LIGHT,(x,y-3,z),(w-4,6,d-4),2)
        b.block("dfaa63",(x,y+h+2,z),(ridge+5,6,top+4),2)

    def gable(y, h, w=258, d=261, c=IVORY, x=0, z=0, courses=3):
        r=w/2
        b.rings([[(x-r*.86,y-4,z+s*(d/2-15)),(x+r*.86,y-4,z+s*(d/2-15)),
                  (x,y+h-4,z+s*(d/2-15))] for s in (-1,1)],c)
        a=atan2(h,r)
        for s in (-1,1):
            for j in range(courses):
                k=(j+.5)/courses
                t.block(("fff5ec","ede5dc")[j%2],(x+s*r*k,y+h*(1-k)+6,z),
                        (hypot(r,h)/courses+7,13,d),2,(0,0,-s*a))
            beam(LIGHT,x+s*r,y,x,y+h,z+d/2,9)
        t.block(WHITE,(x,y+h+7,z),(20,15,d+4),5)

    def round_window(x,y,z,r=19):
        b.oval(WOOD,(x,y,z),(r+5,r+5,5),n=16)
        g.oval(WHITE,(x,y,z+4),(r,r,4),n=16)
        b.block(LIGHT,(x,y,z+8),(4,2*r,3))

    def rooms(base, floors, w=218, d=214, balcony=False):
        for s in (-1,1):
            for j in range(floors):
                y=base+51+j*94
                window(b,g,s*(w/2-40),y,d/2,36,55,balcony=balcony and j>0)
                for z in (-49,49):
                    window(b,g,s*w/2,y,z,41,56,s)
        doorway(b,t,g,base,d/2,41,79)

    def stack(x,y,z=-55):
        b.block("ba6040",(x,y,z),(32,86,34),3)
        b.block(WOOD,(x,y+42,z),(42,12,42),3)
        b.block(INK,(x,y+48,z),(24,5,24))

    def rail(y,z,w=196):
        b.block(OAK,(0,y,z),(w+12,10,37),2)
        b.block(LIGHT,(0,y+38,z+13),(w+8,6,8),2)
        for i in range(9):
            b.block(WOOD,((i-4)*w/8,y+18,z+13),(5,37,6))

    def drum(x,z,y,r,h,c=IVORY,n=16):
        b.lathe(c,(x,y,z),[(0,r,r),(h,r*.96,r*.96)],n)

    def spire(x,z,y,r,h,n=12):
        t.lathe(WHITE,(x,y,z),[(0,r,r),(9,r,r),(h*.68,r*.32,r*.32),(h,0,0)],n)
        b.oval(BRASS,(x,y+h,z),(6,8,6),n=8,m=5)

    def porch(y, width=206):
        for x in (-width/2,-width/4,width/4,width/2):
            b.lathe(IVORY,(x,18,137),[(0,11,11),(10,11,11),(14,7,7),(y-28,7,7),(y-20,11,11)],10)
        t.block(WHITE,(0,y+4,124),(width+34,12,65),3)

    # Each home gets a stone base, front path and planting.
    b.block("a18b7d",(0,7,0),(253,14,277),6)
    b.block("ebd2a7",(0,16,1),(252,6,276),2)
    b.block("ebbc86",(0,9,143),(86,16,48),3)
    for s in (-1,1):
        for j in range(3):
            b.oval(("408744","8ab438","52892a")[j],(s*(53+20*j),23,137),(17,18+4*j,17),n=8,m=5)

    if name == "chalet":
        wall("eed2a2",18,178)
        rooms(18,2)
        for s in (-1,1):
            for y in (105,188):
                b.block(WOOD,(s*111,y,0),(11,16,236))
        rail(112,128)
        gable(189,86,c="ac6440")
        round_window(0,223,116,15)
        stack(71,252)
    elif name == "terrace":
        wall("faf6e6",18,111)
        rooms(18,1)
        t.block(WHITE,(0,133,0),(252,16,245),4)
        wall("c77546",141,94,138,191,-40,-13)
        for x in (-73,-9):
            window(b,g,x,191,83,45,62)
        for s in (-1,1):
            window(b,g,-40+s*69,190,-6,84,58,s)
        t.block(WHITE,(-40,239,-13),(166,15,218),3)
        rail(141,107)
        for z in (-56,45):
            b.block(WOOD,(98,183,z),(9,83,9))
        for j in range(5):
            b.block(OAK,(66,223,46-j*26),(92,9,12))
    elif name == "mansard":
        wall("f4d6b4",18,188)
        rooms(18,2,balcony=True)
        hip(206,82,ridge=178,top=176)
        hip(287,19,184,186,130,115)
        for x in (-59,0,59):
            wall(LIGHT,212,46,41,42,x,103)
            window(b,g,x,233,124,25,32)
            gable(254,19,52,54,x=x,z=103,courses=1)
        stack(-80,285)
    elif name == "windmill":
        drum(0,-6,18,99,182,"e9d4ae")
        for y,r in ((24,103),(181,100)):
            drum(0,-6,y,r,12,WOOD)
        spire(0,-6,197,119,103)
        doorway(b,t,g,18,90,38,71)
        for i in range(4):
            a=pi/6+i*pi/2
            dx,dy=cos(a),sin(a)
            beam(WOOD,0,182,127*dx,182+127*dy,136,10)
            b.block(IVORY,(84*dx,182+84*dy,144),(86,27,6),1,(0,0,a))
            for k in (55,82,109):
                b.block(OAK,(k*dx,182+k*dy,148),(4,27,4),0,(0,0,a))
        b.oval(BRASS,(0,182,149),(16,16,12))
        for s in (-1,1):
            window(b,g,96*s,102,-6,24,53,s)
    elif name == "machiya":
        wall("d4a267",18,109)
        rooms(18,1)
        hip(119,49,ridge=166,top=105)
        wall(IVORY,144,75,195,185)
        for x in range(-84,85,12):
            b.block(WOOD,(x,181,96),(5,63,6))
        hip(220,63,ridge=211)
        for s in (-1,1):
            b.oval("e94028",(69*s,99,140),(13,21,12))
        t.block(WHITE,(0,89,134),(62,28,7))
    elif name == "tudor":
        wall("edcda2",18,99)
        wall(IVORY,117,90,230,226)
        rooms(18,2,230,226)
        gable(202,106)
        for y in (114,202):
            b.block(WOOD,(0,y,119),(242,12,11))
        for x in (-108,-42,0,42,108):
            b.block(WOOD,(x,162,119),(9,90,9))
        for s in (-1,1):
            beam(WOOD,0,208,s*50,252,119)
            beam(WOOD,0,305,s*105,208,119)
        b.block(WOOD,(0,252,120),(10,105,7))
        stack(91,251)
    elif name == "cycladic":
        wall("fff8f2",18,112)
        rooms(18,1)
        wall(IVORY,130,86,125,195,45,-4,12)
        t.oval(WHITE,(45,216,-4),(67,57,94),n=20)
        window(b,g,44,170,94,42,57,balcony=True)
        for j in range(6):
            wall(LIGHT,130,11+12*j,59,25,-62,78-j*25)
        drum(-75,-60,142,43,70)
        t.oval(WHITE,(-75,212,-60),(48,49,48))
    elif name == "deco":
        wall("f9d39c",18,206,214,213)
        rooms(18,2,214,213)
        for i in range(3):
            t.block(WHITE,(0,216+i*22,0),(234-i*48,16,240-i*50),4)
            wall(IVORY,221+i*22,18,204-i*48,212-i*50)
        for s in (-1,1):
            b.block(IVORY,(s*29,189,117),(14,185,15),3)
        g.block(WHITE,(0,196,114),(40,145,8))
        for j in range(5):
            b.block(BRASS,(0,141+29*j,122),(48,5,6))
    elif name == "cottage":
        wall("e2a269",18,125)
        rooms(18,1)
        gable(125,134,c="f9d49d",courses=5)
        round_window(0,179,117,25)
        stack(-78,216)
        for s in (-1,1):
            for j in range(4):
                b.oval("fc9c90",(s*(56+13*j),67,123),(8,9,8),n=7,m=5)
    elif name == "barn":
        wall("b94931",18,149)
        rooms(18,1)
        for x in range(-100,106,20):
            b.block("d4613b",(x,99,110),(6,133,6))
        for s in (-1,1):
            beam(LIGHT,0,236,s*80,162,117)
            b.block(IVORY,(s*102,91,114),(11,146,9))
            for x,y,u,v in ((128,146,89,240),(89,240,0,291)):
                t.block(WHITE,(s*(x+u)/2,(y+v)/2,0),(hypot(x-u,y-v)+9,16,262),2,(0,0,-s*atan2(v-y,x-u)))
        b.rings([[(x,y,z) for x,y in [(-107,150),(107,150),(85,232),(0,282),(-85,232)]] for z in (-107,107)],"b94931")
        window(b,g,0,202,107,51,47)

    elif name == "pavilion":
        for i in range(3):
            w=203-41*i
            y=18+87*i
            wall("ad3b28",y,65,w,w)
            for s in (-1,1):
                window(b,g,s*w*.25,y+36,w*.5,w*.22,33)
                window(b,g,s*w*.5,y+36,0,w*.36,31,s)
                for side in (-1,1):
                    t.stroke(WHITE,[(s*(w*.5+5),y+68,side*(w*.5+5)),
                                    (s*(w*.5+28),y+86,side*(w*.5+28))],[13,3])
            hip(y+62,53,w+52,w+52,w*.53,w*.53)
        b.stroke(BRASS,[(0,293,0),(0,351,0)],[10,2])
        b.oval(BRASS,(0,326,0),(13,14,13))
        doorway(b,t,g,18,102,32,48)
    elif name == "orangery":
        wall("acc8c6",18,124)
        rooms(18,1)
        for x in range(-100,101,25):
            b.block(IVORY,(x,82,111),(5,123,7))
        hip(135,27,ridge=146,top=166)
        g.oval(WHITE,(0,164,0),(108,109,107),n=20,m=14)
        for j in range(6):
            a=pi*j/6
            b.stroke(LIGHT,[(110*cos(a)*cos(k*pi/16),164+111*sin(k*pi/16),110*sin(a)*cos(k*pi/16)) for k in range(17)],4)
        spire(0,0,266,28,42)
    elif name == "keep":
        wall("d1bba8",18,148,191,205)
        rooms(18,1,191,205)
        for j in range(-2,3):
            wall("d6c6b0",164,28,23,31,j*40,88)
        for s in (-1,1):
            drum(s*84,64,18,38,184,"ccb7a5",10)
            drum(s*84,64,198,45,16,"eddbbd",10)
            window(b,g,s*84,143,100,16,43)
            spire(s*84,64,213,49,94)
        drum(0,-36,114,69,135,"ecdbbf",8)
        spire(0,-36,248,80,83,8)
    elif name == "stilts":
        for x in (-91,91):
            for z in (-88,84):
                b.block(WOOD,(x,55,z),(13,89,13))
        for s in (-1,1):
            beam(OAK,s*92,20,-s*90,86,82)
        wall(OAK,90,14,240,239)
        wall("f5b46c",104,106,191,182)
        rooms(104,1,191,182)
        rail(98,118,229)
        hip(207,91,272,248,153)
        for i in range(6):
            b.block(WOOD,(0,26+13*i,165-i*10),(64,8,17))
    elif name == "aframe":
        wall("7d4631",18,48,205)
        gable(42,269,c="c9814d",courses=6)
        doorway(b,t,g,19,117,43,82)
        round_window(0,162,117,29)
        for s in (-1,1):
            window(b,g,s*73,72,117,20,55)
        stack(59,218)
    elif name == "canal":
        wall("d8774e",18,210,199,214)
        rooms(18,2,199,214)
        gable(220,76,w=213,d=214)
        for j in range(4):
            w=213-j*55
            wall("bd6441",220+j*25,25,w,22,z=116)
            b.block(IVORY,(0,246+j*25,116),(w+8,6,26))
        round_window(0,269,130,15)
        for y in (118,216):
            b.block(LIGHT,(0,y,108),(211,10,14))
        for s in (-1,1):
            t.block(WHITE,(s*98,119,115),(10,200,10))
    elif name == "beacon":
        wall("87bdb7",18,117,184,188,19)
        hip(125,51,202,207,155,51,18)
        doorway(b,t,g,18,94,39,70)
        window(b,g,83,76,94,29,42)
        for j in range(4):
            r=55-3*j
            (t if j%2 else b).lathe(WHITE,(-69,18+j*52,20),[(0,r,r),(52,r-3,r-3)],16)
        drum(-69,20,226,61,15,SLATE)
        g.lathe(WHITE,(-69,241,20),[(0,41,41),(56,41,41)])
        for i in range(7):
            a=i*TAU/7
            b.block(BRASS,(-69+42*cos(a),269,20+42*sin(a)),(5,57,5))
        spire(-69,20,296,56,48)
    elif name == "portico":
        wall("f7dfac",18,170)
        rooms(18,2)
        porch(189)
        hip(192,58,ridge=113)
        gable(190,46,197,53,x=0,z=132,courses=1)
        round_window(0,207,148,8)
        for s in (-1,1):
            b.block(IVORY,(s*109,107,108),(18,174,16))
    elif name == "lodge":
        wall("975339",18,128)
        for j in range(7):
            y=28+j*17
            for s in (-1,1):
                b.stroke("b37649",[(-116,y,s*104),(116,y,s*104)],10,8)
                b.stroke("b37649",[(s*106,y,-117),(s*106,y,117)],10,8)
        rooms(18,1,230,229)
        gable(137,91,c="be855d")
        window(b,g,0,170,119,48,33)
        stack(-77,219)
        for s in (-1,1):
            for j in range(3):
                b.lathe(("397556","5c994f","77ac43")[j],(99*s,19+j*29,120),[(0,34-j*4,34-j*4),(61,0,0)],8)
    else:
        assert name == "turret"
        wall("e8a9ab",18,179,192,200,12)
        rooms(18,2,204,200)
        gable(186,92,w=214,d=224,x=17)
        drum(-73,73,18,49,202,"eababb",8)
        for y in (106,211):
            drum(-73,73,y,53,11,LIGHT,8)
        for y in (65,163):
            window(b,g,-73,y,119,31,49)
        spire(-73,73,217,63,119,8)
        round_window(18,220,99,18)
    # Keep all of the eaves inside a third of a lot, including on 48-tile maps.
    vertices = b.vertices+t.vertices+g.vertices
    sx=max(abs(p[0]) for p in vertices)
    sz=max(abs(p[1]) for p in vertices)
    factor=min(132/sx,175/sz)
    assert len(g.faces) and len(t.faces)
    for part in (b,t,g):
        part.vertices=[(x*factor*.001,y*factor*.001,z*factor*.001) for x,y,z in part.vertices]
    return [b,t,g]


def houses():
    for i,name in enumerate(NAMES):
        yield name,make(i,name)
