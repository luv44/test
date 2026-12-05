#!/usr/bin/env python3
"""Line-for-line Python mirror of scripts/core/swing_math.gd and city_layout.gd.

This does NOT run the GDScript. It verifies that the *equations and the generated city*
behave as designed (energy conservation, anchor ranking, route feasibility, no overlaps).
If you edit the .gd constants, edit them here too. Run:  python3 -I tools/verify_logic.py
"""
import math, sys

# ---- swing_math mirror ----
GRAVITY = 24.0; MAX_SPEED = 62.0; STRETCH_GAIN = 6.0; STRETCH_CAP = 18.0
ROPE_FRACTION = 0.90; MIN_ROPE = 8.0

def v_len(a): return math.sqrt(a[0]*a[0]+a[1]*a[1]+a[2]*a[2])
def v_add(a,b): return (a[0]+b[0],a[1]+b[1],a[2]+b[2])
def v_sub(a,b): return (a[0]-b[0],a[1]-b[1],a[2]-b[2])
def v_mul(a,s): return (a[0]*s,a[1]*s,a[2]*s)
def v_dot(a,b): return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
def v_norm(a):
    l = v_len(a); return (0.0,0.0,0.0) if l == 0 else v_mul(a,1.0/l)

def rope_length_for(d): return max(d*ROPE_FRACTION, MIN_ROPE)

def constrain_velocity(pos, vel, anchor, rope_len):
    off = v_sub(pos, anchor); dist = v_len(off)
    if dist < 0.001 or dist < rope_len: return vel
    d = v_mul(off, 1.0/dist); radial = v_dot(vel, d)
    pull = min((dist-rope_len)*STRETCH_GAIN, STRETCH_CAP)
    if radial > -pull: return v_sub(vel, v_mul(d, radial+pull))
    return vel

def pump_velocity(pos, vel, anchor, strength, accel, dt):
    if strength <= 0.0 or v_len(vel) < 0.5: return vel
    radial = v_norm(v_sub(pos, anchor))
    tangent = v_sub(vel, v_mul(radial, v_dot(vel, radial)))
    if v_len(tangent) < 0.001: return vel
    return v_add(vel, v_mul(v_norm(tangent), accel*strength*dt))

def limit_length(v, m):
    l = v_len(v); return v if l <= m else v_mul(v, m/l)

def step(pos, vel, anchor, rope, dt, ps=0.0, pa=0.0):
    v = v_add(vel, (0.0, -GRAVITY*dt, 0.0))
    v = constrain_velocity(pos, v, anchor, rope)
    v = pump_velocity(pos, v, anchor, ps, pa, dt)
    v = limit_length(v, MAX_SPEED)
    return v_add(pos, v_mul(v, dt)), v

def energy(pos, vel): return 0.5*v_dot(vel,vel) + GRAVITY*pos[1]

# ---- city_layout mirror ----
GRID=9; PITCH=80.0; BLOCK=56.0; LOT=27.0; ALLEY=2.0; SEED=7

def hash01(a,b,c):
    x = ((a*73856093) ^ (b*19349663) ^ (c*83492791)) & 0xFFFFFFFF
    x = ((((x >> 16) ^ x) * 0x45d9f3b) & 0xFFFFFFFF)
    x = ((((x >> 16) ^ x) * 0x45d9f3b) & 0xFFFFFFFF)
    x = (x >> 16) ^ x
    return float(x & 0xFFFF)/65535.0

def roundf(x): return math.floor(x+0.5)
def clampf(x,a,b): return max(a,min(b,x))
def lerpf(a,b,t): return a+(b-a)*t

def build_city():
    C=[]; S=[]; T=[]
    half=(GRID-1)*0.5
    for bx in range(GRID):
        for bz in range(GRID):
            if (bx==2 and bz==6) or (bx==6 and bz==2): continue
            cx=(bx-half)*PITCH; cz=(bz-half)*PITCH
            dfc=math.hypot(bx-half,bz-half)/(half*1.4143)
            tall=1.0-clampf(dfc,0.0,1.0)
            for lx in range(2):
                for lz in range(2):
                    key=bx*1000+bz*10+lx*2+lz
                    fx=LOT*(0.72+0.28*hash01(key,SEED,1)); fz=LOT*(0.72+0.28*hash01(key,SEED,2))
                    h=lerpf(22.0,130.0,tall)*(0.55+0.75*hash01(key,SEED,3))
                    h=max(14.0, roundf(h/2.0)*2.0)
                    ox=(lx-0.5)*(LOT+ALLEY); oz=(lz-0.5)*(LOT+ALLEY)
                    C.append((cx+ox,0.0,cz+oz)); S.append((fx,h,fz)); T.append(int(hash01(key,SEED,4)*5.999))
    keep=[i for i in range(len(C)) if not (abs(C[i][0])<PITCH*0.5 and abs(C[i][2])<PITCH*0.5)]
    C=[C[i] for i in keep]; S=[S[i] for i in keep]; T=[T[i] for i in keep]
    C.append((0.0,0.0,0.0)); S.append((30.0,230.0,30.0)); T.append(5)
    return C,S,T

def roof_point(C,S,i): return (C[i][0], S[i][1], C[i][2])

def spawn_position(C,S):
    best=-1; bscore=-1e9
    for i in range(len(C)):
        d=math.hypot(C[i][0],C[i][2])
        if not (60.0<d<110.0 and S[i][1]<100.0): continue
        top=S[i][1]; cover=0
        for h in ((1,0,0),(-1,0,0),(0,0,1),(0,0,-1)):
            o=(C[i][0]+h[0]*18.0,top-3.0,C[i][2]+h[2]*18.0)
            if rank_anchors(C,S,o,v_norm((h[0],0.5,h[2]))): cover+=1
        score=cover*100.0-abs(top-70.0)
        if score>bscore: bscore=score; best=i
    p=roof_point(C,S,best); return (p[0],p[1]+1.5,p[2]), best

ANCHOR_OFFSET=4.0; ARC_MARGIN=0.8; ARC_MIN_Y=4.0; LOS_MARGIN=0.3; LOS_SLACK=1.0; CAND_POOL=12; WIDE_CONE=0.1

def point_in_building(C,S,p,margin):
    for i in range(len(C)):
        if abs(p[0]-C[i][0])<S[i][0]*0.5+margin and abs(p[2]-C[i][2])<S[i][2]*0.5+margin and p[1]<S[i][1]+margin:
            return True
    return False

def segment_clear(C,S,a,b,margin,end_slack):
    d=v_sub(b,a); length=v_len(d)
    if length<0.001: return True
    t_end=max(0.0,1.0-end_slack/length)
    for i in range(len(C)):
        lo=(C[i][0]-S[i][0]*0.5-margin,-1.0,C[i][2]-S[i][2]*0.5-margin)
        hi=(C[i][0]+S[i][0]*0.5+margin,S[i][1]+margin,C[i][2]+S[i][2]*0.5+margin)
        t0=0.0; t1=t_end; hit=True
        for ax in range(3):
            if abs(d[ax])<1e-9:
                if a[ax]<lo[ax] or a[ax]>hi[ax]: hit=False; break
            else:
                ta=(lo[ax]-a[ax])/d[ax]; tb=(hi[ax]-a[ax])/d[ax]
                if ta>tb: ta,tb=tb,ta
                t0=max(t0,ta); t1=min(t1,tb)
                if t0>t1: hit=False; break
        if hit: return False
    return True

def arc_clear(C,S,origin,pivot):
    L=rope_length_for(v_len(v_sub(pivot,origin)))
    hd=(pivot[0]-origin[0],pivot[2]-origin[2]); hl=math.hypot(hd[0],hd[1])
    if hl<0.001: return True
    hd=(hd[0]/hl,hd[1]/hl)
    dy=origin[1]-pivot[1]
    th0=abs(math.atan2(-hl,-dy))        # swing angle from straight down at the start
    for k in (-2,-1,0,1,2,3):           # approach side (start -> bottom), bottom, then forward side
        th=th0*k/3.0
        q=(pivot[0]+hd[0]*L*math.sin(th),pivot[1]-L*math.cos(th),pivot[2]+hd[1]*L*math.sin(th))
        if q[1]<ARC_MIN_Y or point_in_building(C,S,q,ARC_MARGIN): return False
    return True

def rank_anchors(C,S,origin,aim,max_range=95.0,min_rise=5.0,cone_cos=0.45,limit=4):
    r=_rank_pass(C,S,origin,aim,max_range,min_rise,cone_cos,limit)
    if not r: r=_rank_pass(C,S,origin,aim,max_range,min_rise,WIDE_CONE,limit)   # aim-assist fallback
    return r

def _rank_pass(C,S,origin,aim,max_range,min_rise,cone_cos,limit):
    pts=[]; scs=[]
    for i in range(len(C)):
        c=C[i]
        if math.hypot(c[0]-origin[0],c[2]-origin[2])>max_range+30.0: continue
        top=S[i][1]
        if top<origin[1]+min_rise: continue
        hx=S[i][0]*0.5; hz=S[i][2]*0.5
        for sx in (-1.0,0.0,1.0):
            for sz in (-1.0,0.0,1.0):
                if sx==0.0 and sz==0.0: continue
                out=v_norm((sx,0.0,sz))
                p=(c[0]+sx*hx+out[0]*ANCHOR_OFFSET, top, c[2]+sz*hz+out[2]*ANCHOR_OFFSET)
                to=v_sub(p,origin); d=v_len(to)
                if d>max_range or d<6.0: continue
                if p[1]-rope_length_for(d)<ARC_MIN_Y: continue   # rope too long for this pivot height: arc would scrape the ground
                align=v_dot(v_norm(to),aim)
                if align<cone_cos: continue
                hdir=v_norm((to[0],0.0,to[2]))
                if v_dot(hdir,out)<-0.35: continue      # swing would carry us into this face
                pts.append(p); scs.append(align*2.0-abs(d-45.0)/90.0)
    result=[]
    for _ in range(min(CAND_POOL,len(pts))):
        bi=max(range(len(pts)),key=lambda k:scs[k])
        p=pts[bi]; scs[bi]=-1e9
        if segment_clear(C,S,origin,p,LOS_MARGIN,LOS_SLACK) and arc_clear(C,S,origin,p):
            result.append(p)
            if len(result)>=limit: break
    return result

GATE0_OFFSETS=(18.0,24.0,30.0,38.0,46.0)

def build_route(C,S,start,heading,gates):
    route=[]; cur=start; used={cur}
    dir_=v_norm((heading[0],0.0,heading[2]))
    rp=roof_point(C,S,cur)
    g0=(rp[0]+dir_[0]*GATE0_OFFSETS[-1],rp[1]+4.0,rp[2]+dir_[2]*GATE0_OFFSETS[-1])
    for off in GATE0_OFFSETS:
        cand=(rp[0]+dir_[0]*off,rp[1]+4.0,rp[2]+dir_[2]*off)
        if not point_in_building(C,S,cand,3.0): g0=cand; break
    route.append(g0)
    for _ in range(gates-1):
        best=-1; bs=-1e9
        for j in range(len(C)):
            if j in used: continue
            d3=(C[j][0]-C[cur][0],0.0,C[j][2]-C[cur][2]); d=v_len(d3)
            if d<26.0 or d>84.0: continue
            align=v_dot(v_norm(d3),dir_)
            if align<0.5: continue
            if S[j][1]>S[cur][1]+45.0: continue
            score=align*3.0+hash01(j,SEED,9)-abs(S[j][1]-S[cur][1])/80.0
            if score>bs: bs=score; best=j
        if best<0: break
        used.add(best)
        nd=v_norm((C[best][0]-C[cur][0],0.0,C[best][2]-C[cur][2]))
        dir_=v_norm(v_add(v_mul(dir_,0.5),v_mul(nd,0.5)))
        cur=best; rp=roof_point(C,S,cur); route.append((rp[0],rp[1]+9.0,rp[2]))
    return route

def nearest_building(C,p):
    best=0; bd=1e12
    for i in range(len(C)):
        d=(C[i][0]-p[0])**2+(C[i][2]-p[2])**2
        if d<bd: bd=d; best=i
    return best

# ---- checks ----
fails=0
def check(name, ok, detail=""):
    global fails
    print(("PASS " if ok else "FAIL ")+name+(" - "+detail if detail else ""))
    if not ok: fails+=1

def pendulum(dt, pump=0.0, secs=12.0, rope_frac=1.0):
    anchor=(0.0,70.0,0.0); pos=(-28.0,38.0,0.0); vel=(0.0,0.0,0.0)
    d0=v_len(v_sub(pos,anchor)); rope=d0*rope_frac
    e0=energy(pos,vel); emax=e0; ms=0.0; vmax=0.0
    for n in range(int(secs/dt)):
        pos,vel=step(pos,vel,anchor,rope,dt,pump,14.0)
        ms=max(ms,v_len(vel) and v_len(v_sub(pos,anchor))-rope); vmax=max(vmax,v_len(vel))
        emax=max(emax,energy(pos,vel))
    return e0,emax,ms,vmax,rope

for dt in (1/60,1/120,1/144):
    e0,emax,ms,vmax,rope=pendulum(dt)
    g=(emax-e0)/(GRAVITY*rope)
    check(f"taut pendulum conserves energy dt={dt:.4f}", g<0.01, f"gain/(g*L)={g:.4f} vmax={vmax:.1f}")
    check(f"taut pendulum rope stretch small dt={dt:.4f}", ms<0.2, f"{ms:.3f} m")
    e0,emax,ms,vmax,rope=pendulum(dt,rope_frac=ROPE_FRACTION)
    g=(emax-e0)/(GRAVITY*rope)
    check(f"attach yank (0.9 rope) bounded dt={dt:.4f}", g<0.35 and vmax<35.0, f"gain/(g*L)={g:.3f} vmax={vmax:.1f}")
e0,emax_p,ms,vmax_p,_=pendulum(1/120,pump=1.0)
e1,emax_n,_,_,_=pendulum(1/120)
check("pump adds energy", emax_p>emax_n+50.0, f"pumped Emax={emax_p:.0f} vs {emax_n:.0f}")
check("speed cap respected", vmax_p<=MAX_SPEED+1e-6, f"vmax={vmax_p:.1f}")
p,v=step((0,10,0),(0,0,0),(0,100,0),200.0,1/120)
check("slack rope = free fall", abs(v[1]+GRAVITY/120)<1e-9)
# release keeps momentum
rv=(20.0,5.0,0.0); boost=min(v_len(rv)*0.12,5.0)
check("release boost bounded", 0<boost<=5.0)

C,S,T=build_city()
check("city size", 100<len(C)<400, f"{len(C)} buildings")
# overlap test (XZ AABB)
ov=0
for i in range(len(C)):
    for j in range(i+1,len(C)):
        if abs(C[i][0]-C[j][0])<(S[i][0]+S[j][0])*0.5 and abs(C[i][2]-C[j][2])<(S[i][2]+S[j][2])*0.5: ov+=1
check("no footprint overlaps", ov==0, f"{ov} overlaps")
hs=[s[1] for s in S]
check("height variety", min(hs)>=14 and max(hs)==230 and len({round(h) for h in hs})>25, f"min={min(hs)} max={max(hs)} distinct={len({round(h) for h in hs})}")
sp,sb=spawn_position(C,S)
check("spawn on a roof", sp[1]>=40, f"spawn={tuple(round(x,1) for x in sp)}")
# anchor availability by altitude, sampled only in free air (not inside a building)
import random
rnd=random.Random(1)
def free_air(y_lo,y_hi):
    while True:
        p=(rnd.uniform(-300,300),rnd.uniform(y_lo,y_hi),rnd.uniform(-300,300))
        if not point_in_building(C,S,p,1.0) and not point_in_building(C,S,(p[0],p[1]-1.3,p[2]),1.0): return p
# need / need_any are REGRESSION FLOORS set just under the measured baseline (80/86/59/40 %, 83/93/83/54 %).
for lo,hi,need,need_any in ((2,10,0.70,0.78),(10,30,0.78,0.88),(30,60,0.50,0.78),(60,100,0.32,0.45)):
    ok=0; any_ok=0; n=300
    for _ in range(n):
        x,y,z=free_air(lo,hi)
        ang=rnd.uniform(0,6.283); aim=v_norm((math.cos(ang),0.5,math.sin(ang)))
        ok+= len(rank_anchors(C,S,(x,y,z),aim))>0
        any_ok+= any(len(rank_anchors(C,S,(x,y,z),v_norm((math.cos(a*0.7854),0.5,math.sin(a*0.7854)))))>0 for a in range(8))
    check(f"anchors y={lo}-{hi} m: random aim", ok/n>=need, f"{ok}/{n} = {ok/n:.1%} (need {need:.0%})")
    check(f"anchors y={lo}-{hi} m: any of 8 headings", any_ok/n>=need_any, f"{any_ok}/{n} = {any_ok/n:.1%} (need {need_any:.0%})")
bad=0
for _ in range(200):
    o=free_air(25,90); a=v_norm((rnd.uniform(-1,1),0.4,rnd.uniform(-1,1)))
    for p in rank_anchors(C,S,o,a):
        if p[1]<o[1]+5.0 or v_dot(v_norm(v_sub(p,o)),a)<WIDE_CONE-1e-9: bad+=1
check("anchors always above and ahead", bad==0)
# swing feasibility: attach to best anchor from a roof spawn, swing, can we cover distance?
jump=[]
for h in ((1,0,0),(-1,0,0),(0,0,1),(0,0,-1)):
    o=(sp[0]+h[0]*18.0,sp[1]-3.0,sp[2]+h[2]*18.0)
    jump.append(len(rank_anchors(C,S,o,v_norm((h[0],0.5,h[2])))))
check("anchors exist just off the spawn roof in at least 2 headings", sum(1 for x in jump if x>0)>=2, f"counts (+x,-x,+z,-z)={jump}")
# routes
GATE_RADIUS=6.5
start=nearest_building(C,sp)
routes=[]
for k,h in enumerate(((1,0,0),(0,0,1),(0,0,-1))):
    r=build_route(C,S,start,h,8); routes.append(r)
    gaps=[v_len(v_sub(r[i+1],r[i])) for i in range(len(r)-1)]
    print(f"   route {k} heading {h}: {len(r)} gates, max gap {max(gaps) if gaps else 0:.0f} m, gate0={tuple(round(x) for x in r[0])}")
    check(f"route {k} has >=6 gates and gaps<=110m", len(r)>=6 and max(gaps)<=110.0)
    check(f"route {k} no gate inside a building", not any(point_in_building(C,S,g,2.0) for g in r))
firsts=[r[0] for r in routes]
sep=min(v_len(v_sub(firsts[i],firsts[j])) for i in range(3) for j in range(i+1,3))
check("gate-0 of each route more than 2x gate radius apart (each route can be started)", sep>2*GATE_RADIUS, f"min separation {sep:.1f} m")
near_spawn=min(v_len(v_sub(f,(sp[0],sp[1]+1.0,sp[2]))) for f in firsts)
check("no gate-0 within gate radius of the spawn (no accidental start)", near_spawn>GATE_RADIUS+4.0, f"nearest {near_spawn:.1f} m")
# swing-vs-collision: player swings TOWARD the pivot, free-air starts, 3 s, vs building boxes
def swing_collision(n_target=600):
    rr=random.Random(5); n=0; before_bottom=0; any_hit=0
    while n<n_target:
        y=rr.uniform(15,70); pt=(rr.uniform(-300,300),y,rr.uniform(-300,300))
        if point_in_building(C,S,pt,1.0) or point_in_building(C,S,(pt[0],pt[1]-1.3,pt[2]),1.0): continue
        ang=rr.uniform(0,6.283); aim=v_norm((math.cos(ang),0.5,math.sin(ang)))
        r=rank_anchors(C,S,pt,aim)
        if not r: continue
        pv=r[0]; hd=v_norm((pv[0]-pt[0],0,pv[2]-pt[2])); sp_=rr.uniform(6,14)
        pos=pt; vel=(hd[0]*sp_,0.0,hd[2]*sp_); rope=rope_length_for(v_len(v_sub(pos,pv))); dt=1/120
        n+=1; hit_t=None; bottom_t=None
        for k in range(int(3.0/dt)):
            pos,vel=step(pos,vel,pv,rope,dt); t=(k+1)*dt
            if bottom_t is None and pos[1]<pv[1]-rope+0.5: bottom_t=t
            if pos[1]-1.3<0 or point_in_building(C,S,pos,0.4) or point_in_building(C,S,(pos[0],pos[1]-1.3,pos[2]),0.4):
                hit_t=t; break
        if hit_t is not None:
            any_hit+=1
            if bottom_t is None or hit_t<bottom_t: before_bottom+=1
    return n,before_bottom,any_hit
n,bb,ah=swing_collision()
check("swings that hit geometry BEFORE the arc bottom <= 6%", bb/n<=0.06, f"{bb}/{n} = {bb/n:.1%}")
check("swings that hit geometry anywhere in 3 s (no release) <= 15%", ah/n<=0.15, f"{ah}/{n} = {ah/n:.1%}")
print("ALL PASS" if fails==0 else f"{fails} FAILED")
sys.exit(1 if fails else 0)
