"""'The Puppy in the Rain' - acting generator.  Pure-python trajectory (usable by camera code) + pose generator that emits
keyframes in the ORIGINAL roblox-animation schema (extension: per-key "world":{"pos","yaw"})."""
import math

FPS = 30
END = 600
Y_WALK = 2.4
X0 = -3.6
PUPPY = (1.5, 1.55)
KNEEL_AT = (1.34, 1.97)    # armature origin while kneeling


def sm(a, b, f):
    t = min(1.0, max(0.0, (f - a) / float(b - a)))
    return t * t * (3 - 2 * t)


def lerp(a, b, t):
    return a + (b - a) * t


def v_walk(f):
    t = f / FPS
    return 0.85 * (1 - sm(4.2 * FPS, 5.3 * FPS, f)) if f < 200 else 0.0


# -------- trajectory (position, yaw, walk speed) per frame, computed once
_traj = []


def _build_traj():
    x, y, yaw = X0, Y_WALK, 90.0
    p0 = None
    arrive = None
    for f in range(0, END + 1):
        if f <= 200:
            sp = v_walk(f)
            x += sp / FPS
        elif f == 201:
            sp = 0.0
        if f == 290:
            p0 = (x, y)
        if 290 <= f <= 352:
            # approach walk towards the kneel spot
            s0, s1 = sm(290, 352, f - 1), sm(290, 352, f)
            nx = lerp(p0[0], KNEEL_AT[0], s1)
            ny = lerp(p0[1], KNEEL_AT[1], s1)
            sp = math.hypot(nx - x, ny - y) * FPS
            x, y = nx, ny
        elif f > 352:
            x, y = KNEEL_AT
            sp = 0.0
        elif f > 200:
            sp = 0.0
        # yaw: walk +X (90) -> turn towards puppy f230..290 -> final kneel facing
        face = math.degrees(math.atan2(PUPPY[0] - KNEEL_AT[0], -(PUPPY[1] - KNEEL_AT[1])))
        mid = math.degrees(math.atan2(PUPPY[0] - 0.44, -(PUPPY[1] - Y_WALK)))
        yaw = 90.0
        if f > 230:
            yaw = lerp(90.0, mid, sm(230, 290, f))
        if f > 290:
            yaw = lerp(mid, face, sm(290, 350, f))
        _traj.append((x, y, yaw, sp))


_build_traj()


def milo(f):
    f = max(0, min(END, int(round(f))))
    return _traj[f]


def facing(yaw):
    r = math.radians(yaw)
    return (math.sin(r), -math.cos(r))


def right_vec(yaw):
    fx, fy = facing(yaw)
    return (fy, -fx)


# -------- phase of the walk cycle (integrates speed so feet cadence follows velocity)
_phase = [0.0]
for f in range(1, END + 1):
    _phase.append(_phase[-1] + 2 * math.pi * (_traj[f][3] / FPS) / 0.9)

STRIDE = 0.9


def walk_pose(f, w):
    """Walk-cycle bones scaled by weight w (0..1)."""
    ph = _phase[f]
    s, c = math.sin(ph), math.cos(ph)
    A = 24 * w
    b = {}
    for side, sg in (("R", 1), ("L", -1)):
        sw = s * sg  # >0 => this leg swings forward
        sph = math.sin(ph if side == "R" else ph + math.pi)  # per-leg phase
        thigh = -A * sph
        knee = w * (6 + 46 * max(0.0, -sph + 0.35) / 1.35)
        foot = -(thigh * 0.55) - knee * 0.25 + w * 6 * max(0.0, -sph)
        b[f"FK_UpperLeg.{side}"] = {"rot": [thigh, 0, 0]}
        b[f"FK_LowerLeg.{side}"] = {"rot": [knee, 0, 0]}
        b[f"FK_Foot.{side}"] = {"rot": [foot, 0, 0]}
        arm = (+18 * w * sph)
        b[f"FK_UpperArm.{side}"] = {"rot": [arm, 6 if side == "R" else -6, 0]}
        b[f"FK_LowerArm.{side}"] = {"rot": [-(18 + 10 * w + 8 * w * max(0.0, -sph)), 0, 0]}
    b["ROOT"] = {"rot": [0, 0, 0], "loc": [0.012 * w * math.sin(ph), 0, -0.012 * w + 0.022 * w * math.cos(2 * ph)]}
    b["TORSO"] = {"rot": [4 * w, 0, 5 * w * math.sin(ph)]}
    b["UpTorso"] = {"rot": [3 * w, 0, -6 * w * math.sin(ph)]}
    return b


def head_gaze(f):
    """(pitch rx, yaw rz, tilt ry) of the HEAD relative to UpTorso."""
    pts = [  # frame, pitch, yaw, tilt   (yaw<0 = looking to Milo's right)
        (0, 9, 0, 0), (120, 8, 0, 0), (150, 6, 2, 0), (166, 6, 2, 0), (184, 10, -40, 0), (225, 8, -40, 3),
        (290, 16, 0, 2), (345, 24, 0, 2), (402, -6, 0, 4), (452, -8, 0, 3), (505, 10, 0, 5), (545, 16, -6, 7), (600, 14, -8, 8),
    ]
    for (f0, a0, b0, c0), (f1, a1, b1, c1) in zip(pts, pts[1:]):
        if f0 <= f <= f1:
            t = sm(f0, f1, f)
            return lerp(a0, a1, t), lerp(b0, b1, t), lerp(c0, c1, t)
    return pts[-1][1:]


def expression_timeline():
    """[(frame, expr)] chronological, blinks included (they return to the current base)."""
    base = [(0, "neutral"), (168, "curious"), (198, "surprised"), (222, "worried"), (330, "worried"), (396, "worried"),
            (470, "tender"), (556, "joy"), (586, "tender")]
    blinks = [58, 118, 150, 212, 262, 300, 350, 410, 455, 520, 575]
    ev = [(f, e) for f, e in base]
    for bf in blinks:
        cur = [e for f, e in base if f <= bf][-1]
        ev.append((bf, "blink"))
        ev.append((bf + 5, cur))
    ev.sort(key=lambda x: x[0])
    # the first entry must be the base layer (only 'neutral' at frame 0)
    return ev


def pose_at(f):
    """Non-IK pose (bones dict) + world for frame f."""
    x, y, yaw, sp = milo(f)
    w = min(1.0, sp / 0.85)
    b = walk_pose(f, w)
    # breathing + idle weight
    br = math.sin(f / FPS * 2 * math.pi * 0.28)
    idle = 1 - w
    b["UpTorso"]["rot"][0] += 1.2 * br * idle
    b["FK_UpperArm.R"]["rot"][1] += 4
    b["FK_UpperArm.L"]["rot"][1] -= 4
    # surprise: hands up to chest f196-226
    sp_w = sm(192, 204, f) * (1 - sm(236, 262, f))
    for side in "RL":
        u, l = b[f"FK_UpperArm.{side}"]["rot"], b[f"FK_LowerArm.{side}"]["rot"]
        u[0] = lerp(u[0], -34, sp_w)
        l[0] = lerp(l[0], -78, sp_w)
        u[1] = lerp(u[1], 12 if side == "R" else -12, sp_w)
    b["UpTorso"]["rot"][0] -= 4 * sp_w   # flinch back
    # kneel
    kn = sm(350, 406, f) * (1 - sm(494, 552, f))
    lean = sm(380, 420, f) * (1 - sm(468, 530, f))
    if kn > 0:
        stand = {k: [list(v.get("rot", [0, 0, 0])), list(v.get("loc", [0, 0, 0]))] for k, v in b.items()}
        kneel = {
            "FK_UpperLeg.L": [-92, -42, 0], "FK_LowerLeg.L": [92, 0, 0], "FK_Foot.L": [0, 0, 0],
            "FK_UpperLeg.R": [2, 0, 0], "FK_LowerLeg.R": [90, 0, 0], "FK_Foot.R": [90, 0, 0],
        }
        for k, r in kneel.items():
            cur = b[k]["rot"]
            for i in range(3):
                cur[i] = lerp(cur[i], r[i], kn)
        b["ROOT"]["loc"][2] = lerp(b["ROOT"]["loc"][2], -0.30, kn)
        b["ROOT"]["loc"][1] = lerp(b["ROOT"]["loc"][1], -0.06, kn * lean)
    b["TORSO"]["rot"][0] += 20 * lean
    b["UpTorso"]["rot"][0] += 30 * lean
    p, yw, tl = head_gaze(f)
    b["HEAD"] = {"rot": [p - 6 * w, tl, yw]}
    return b, {"pos": [x, y, 0.0], "yaw": yaw}


# ---------------------------------------------------------------- hands / puppy targets (world space)
IK_START, IK_END = 394, 560
HOLD = (0.0, 0.0, 0.0)


def puppy_rest_world():
    return (PUPPY[0], PUPPY[1], 0.0)


def hold_targets(f):
    """World targets of (right hand, left hand) during the scoop/carry, and puppy root pose (x,y,z,yaw). None before reach."""
    x, y, yaw, _ = milo(f)
    fx, fy = facing(yaw)
    rx_, ry_ = right_vec(yaw)
    C = (PUPPY[0], PUPPY[1], 0.13)
    z_up = sm(452, 504, f)
    # hand targets around the puppy then carried to the chest
    side_lat, side_z = 0.165, 0.10
    chest_lat, chest_fwd, chest_z = 0.135, 0.29, 0.60 + 0.20 * sm(490, 550, f)
    lat = lerp(side_lat, chest_lat, z_up)
    out = []
    for sg in (+1, -1):                 # +1 = right hand
        s_pos = (C[0] + sg * rx_ * side_lat, C[1] + sg * ry_ * side_lat, side_z)
        c_pos = (x + fx * chest_fwd + sg * rx_ * chest_lat, y + fy * chest_fwd + sg * ry_ * chest_lat, chest_z)
        out.append(tuple(lerp(s_pos[i], c_pos[i], z_up) for i in range(3)))
    mid = tuple((out[0][i] + out[1][i]) / 2 for i in range(3))
    # puppy rides on the hands once they close in (f440)
    follow = sm(440, 462, f)
    if follow <= 0:
        return out, None
    left = (-rx_, -ry_)
    yaw_hold = math.degrees(math.atan2(left[0], -left[1]))
    yaw0 = -75.0
    while yaw_hold - yaw0 > 180:
        yaw_hold -= 360
    while yaw_hold - yaw0 < -180:
        yaw_hold += 360
    py = lerp(yaw0, yaw_hold, sm(452, 504, f))
    # blend between resting spot and hands' midpoint (puppy root is at its feet)
    rest = (PUPPY[0], PUPPY[1], 0.02)
    pos = (lerp(rest[0], mid[0], follow), lerp(rest[1], mid[1], follow), lerp(rest[2], mid[2] - 0.05, follow))
    return out, (pos[0], pos[1], pos[2], py)


def key_frames():
    ks = list(range(0, END + 1, 3))
    if END not in ks:
        ks.append(END)
    return ks
