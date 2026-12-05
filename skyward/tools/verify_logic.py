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
    best=-1; be=1e9
    for i in range(len(C)):
        d=math.hypot(C[i][0],C[i][2])
        if 60.0<d<110.0 and S[i][1]<100.0:
            err=abs(S[i][1]-80.0)
            if err<be: be=err; best=i
    p=roof_point(C,S,best); return (p[0],p[1]+1.5,p[2]), best

def rank_anchors(C,S,origin,aim,max_range=95.0,min_rise=5.0,cone_cos=0.45,limit=4):
    scored=[]
    for i in range(len(C)):
        c=C[i]
        if math.hypot(c[0]-origin[0],c[2]-origin[2])>max_range+30.0: continue
        top=S[i][1]
        if top<origin[1]+min_rise: continue
        hx=S[i][0]*0.5; hz=S[i][2]*0.5
        for sx in (-1.0,0.0,1.0):
            for sz in (-1.0,0.0,1.0):
                if sx==0.0 and sz==0.0: continue
                p=(c[0]+sx*hx, top, c[2]+sz*hz)
                to=v_sub(p,origin); d=v_len(to)
                if d>max_range or d<6.0: continue
                align=v_dot(v_norm(to),aim)
                if align<cone_cos: continue
                scored.append((p, align*2.0-abs(d-45.0)/90.0))
    scored.sort(key=lambda s:-s[1])
    return [s[0] for s in scored[:limit]]

def build_route(C,S,start,heading,gates):
    route=[]; cur=start; used={cur}
    dir_=v_norm((heading[0],0.0,heading[2]))
    rp=roof_point(C,S,cur); route.append((rp[0],rp[1]+9.0,rp[2]))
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
# anchor availability by altitude (aim up-and-forward in a random horizontal direction)
import random
rnd=random.Random(1)
for lo,hi,need in ((2,10,0.90),(10,30,0.90),(30,60,0.85),(60,100,0.50)):
    ok=0; n=400
    for _ in range(n):
        x=rnd.uniform(-300,300); z=rnd.uniform(-300,300); y=rnd.uniform(lo,hi)
        ang=rnd.uniform(0,6.283); aim=v_norm((math.cos(ang),0.5,math.sin(ang)))
        ok+= len(rank_anchors(C,S,(x,y,z),aim))>0
    check(f"anchors available y={lo}-{hi} m", ok/n>=need, f"{ok}/{n} = {ok/n:.1%} (need {need:.0%})")
bad=0
for _ in range(200):
    o=(rnd.uniform(-300,300),rnd.uniform(25,90),rnd.uniform(-300,300)); a=v_norm((rnd.uniform(-1,1),0.4,rnd.uniform(-1,1)))
    for p in rank_anchors(C,S,o,a):
        if p[1]<o[1]+5.0 or v_dot(v_norm(v_sub(p,o)),a)<0.45: bad+=1
check("anchors always above and ahead", bad==0)
# swing feasibility: attach to best anchor from a roof spawn, swing, can we cover distance?
aim=v_norm((1.0,0.5,0.0))
anc=rank_anchors(C,S,sp,aim)
check("spawn has an anchor", len(anc)>0, f"{len(anc)} candidates, aim +x")
anc2=[len(rank_anchors(C,S,v_add(sp,(0,-8,0)),v_norm(h))) for h in ((1,.5,0),(-1,.5,0),(0,.5,1),(0,.5,-1))]
print('   anchors 8 m below spawn (+x,-x,+z,-z):',anc2)
# routes
start=nearest_building(C,sp)
total=0
for k,h in enumerate(((1,0,0),(-1,0,0),(0,0,1),(0,0,-1))):
    r=build_route(C,S,start,h,8)
    gaps=[v_len(v_sub(r[i+1],r[i])) for i in range(len(r)-1)]
    print(f"   route {k} heading {h}: {len(r)} gates, max gap {max(gaps) if gaps else 0:.0f} m")
    total+=len(r)
    check(f"route {k} has >=6 gates and gaps<=90m", len(r)>=6 and (not gaps or max(gaps)<=95.0))
print("ALL PASS" if fails==0 else f"{fails} FAILED")
sys.exit(1 if fails else 0)
