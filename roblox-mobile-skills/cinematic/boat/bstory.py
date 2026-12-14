"""'Milo and the Paper Boat' - trajectories + acting (pure python; frames at 30 fps, aligned to the voice-over)."""
import math

FPS = 30
END = 879
SW_Y = 1.62                 # sidewalk line Milo walks / kneels on (curb edge is y~1.0)
LAUNCH = (-1.2, 0.92)       # puddle where the boat is put in
DRAIN_X = 8.3
KN_A, KN_B, KN_C, KN_D = 118, 140, 165, 192


def sm(a, b, f):
    t = min(1.0, max(0.0, (f - a) / float(b - a)))
    return t * t * (3 - 2 * t)


def lerp(a, b, t):
    return a + (b - a) * t


def herm(pts, f):
    """Cubic Hermite through (frame, value, slope-per-frame) points; constant outside."""
    if f <= pts[0][0]:
        return pts[0][1]
    if f >= pts[-1][0]:
        return pts[-1][1]
    for (f0, a, m0), (f1, b, m1) in zip(pts, pts[1:]):
        if f0 <= f <= f1:
            h = f1 - f0
            t = (f - f0) / h
            t2, t3 = t * t, t * t * t
            return (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * h * m0 + (-2 * t3 + 3 * t2) * b + (t3 - t2) * h * m1


BX = [(150, -1.2, 0.0), (188, -1.1, 0.004), (243, 1.3, 0.05), (315, 5.0, 0.052), (385, 8.0, 0.032), (404, DRAIN_X, 0.0),
      (492, DRAIN_X, 0.0), (522, 9.4, 0.05), (560, 12.0, 0.068), (620, 16.3, 0.062), (662, 19.0, 0.0)]
MX = [(0, -3.4, 0.045), (40, -1.6, 0.02), (57, -1.2, 0.0), (243, -1.2, 0.0), (265, 0.6, 0.1), (300, 3.6, 0.105), (335, 6.5, 0.08),
      (372, 7.2, 0.0), (492, 7.2, 0.0), (520, 8.3, 0.04), (560, 10.9, 0.066), (600, 13.9, 0.07), (640, 16.7, 0.05), (672, 18.2, 0.0)]
YAW = [(0, 90, 0), (34, 90, 0), (57, 0, 0), (181, 0, 0), (215, 55, 0), (250, 90, 0), (372, 90, 0), (390, 48, 0), (450, 60, 0),
       (505, 70, 0), (524, 90, 0), (640, 90, 0), (690, 0, 0), (879, 0, 0)]


def boat_xy(f):
    x = herm(BX, f)
    y = lerp(LAUNCH[1], 0.62, sm(185, 243, f))
    y = lerp(y, 0.86, sm(640, 662, f))
    return x, y


def milo(f):
    f = max(0, min(END, int(round(f))))
    return _traj[f]


_traj = []
_prev = None
for _f in range(0, END + 1):
    x = herm(MX, _f)
    # yaw needs unwrapping-free interpolation (all keys are within 0..90)
    pts = [(a, b, 0.0) for a, b, _ in YAW]
    yaw = pts[0][1]
    for (f0, a, _m), (f1, b, _m2) in zip(pts, pts[1:]):
        if f0 <= _f <= f1:
            yaw = lerp(a, b, sm(f0, f1, _f))
    if _f > pts[-1][0]:
        yaw = pts[-1][1]
    sp = 0.0 if _prev is None else abs(x - _prev) * FPS
    _prev = x
    kn = sm(KN_A, KN_B, _f) * (1 - sm(KN_C, KN_D, _f))
    _traj.append((x, SW_Y - 0.26 * kn, yaw, sp))

_phase = [0.0]
for _f in range(1, END + 1):
    sp = _traj[_f][3]
    stride = lerp(0.9, 1.9, min(1.0, max(0.0, (sp - 0.9) / 2.0)))
    _phase.append(_phase[-1] + 2 * math.pi * (sp / FPS) / stride)


def facing(yaw):
    r = math.radians(yaw)
    return (math.sin(r), -math.cos(r))


def right_vec(yaw):
    fx, fy = facing(yaw)
    return (fy, -fx)


def walk_pose(f, w):
    ph = _phase[f]
    A = 24 * w
    b = {}
    run = max(0.0, w - 1.0)
    for side in ("R", "L"):
        sph = math.sin(ph if side == "R" else ph + math.pi)
        thigh = -A * sph
        knee = w * (6 + 46 * max(0.0, -sph + 0.35) / 1.35)
        foot = -(thigh * 0.55) - knee * 0.25 + w * 6 * max(0.0, -sph)
        b[f"FK_UpperLeg.{side}"] = {"rot": [thigh, 0, 0]}
        b[f"FK_LowerLeg.{side}"] = {"rot": [knee, 0, 0]}
        b[f"FK_Foot.{side}"] = {"rot": [foot, 0, 0]}
        b[f"FK_UpperArm.{side}"] = {"rot": [18 * w * sph * (1 + run), 6 if side == "R" else -6, 0]}
        b[f"FK_LowerArm.{side}"] = {"rot": [-(18 + 10 * w + 8 * w * max(0.0, -sph) + 50 * run), 0, 0]}
    b["ROOT"] = {"rot": [0, 0, 0], "loc": [0.012 * w * math.sin(ph), 0, -0.012 * w + 0.022 * w * math.cos(2 * ph) + 0.02 * run * abs(math.sin(ph))]}
    b["TORSO"] = {"rot": [4 * w + 10 * run, 0, 5 * w * math.sin(ph)]}
    b["UpTorso"] = {"rot": [3 * w + 6 * run, 0, -6 * w * math.sin(ph)]}
    return b


GAZE = [  # frame, pitch, yaw(<0 = Milo's right), tilt
    (0, 8, 0, 0), (50, 10, 0, 0), (70, 28, 0, 2), (120, 30, 0, 3), (140, 34, 0, 2), (175, 22, 0, 0), (196, 4, 20, 0),
    (225, 6, 34, 0), (250, 6, 0, 0), (330, 6, -14, 0), (372, 12, -38, 0), (440, 16, -40, 2), (470, 14, -50, 3),
    (500, 8, -20, 3), (540, 6, -22, 0), (640, 6, -14, 0), (690, 4, 0, 2), (879, 4, 0, 4),
]


def head_gaze(f):
    for (f0, a0, b0, c0), (f1, a1, b1, c1) in zip(GAZE, GAZE[1:]):
        if f0 <= f <= f1:
            t = sm(f0, f1, f)
            return lerp(a0, a1, t), lerp(b0, b1, t), lerp(c0, c1, t)
    return GAZE[-1][1:]


def expression_timeline():
    base = [(0, "neutral"), (57, "tender"), (125, "curious"), (181, "surprised"), (243, "worried"), (330, "worried"),
            (403, "worried"), (449, "surprised"), (478, "joy"), (560, "joy"), (649, "tender"), (700, "joy"), (879, "joy")]
    blinks = [30, 96, 150, 212, 270, 340, 420, 466, 520, 590, 660, 730, 800]
    ev = list(base)
    for bf in blinks:
        cur = [e for f, e in base if f <= bf][-1]
        ev += [(bf, "blink"), (bf + 5, cur)]
    ev.sort(key=lambda x: x[0])
    return ev




def pose_at(f):
    x, y, yaw, sp = milo(f)
    w = min(1.6, sp / 0.85)
    b = walk_pose(f, w)
    br = math.sin(f / FPS * 2 * math.pi * 0.28)
    idle = max(0.0, 1 - w)
    b["UpTorso"]["rot"][0] += 1.2 * br * idle
    b["FK_UpperArm.R"]["rot"][1] += 4
    b["FK_UpperArm.L"]["rot"][1] -= 4
    # surprise at the wind (hands up) f183-215, at the frog f445-470
    sp_w = max(sm(183, 195, f) * (1 - sm(205, 225, f)), sm(443, 452, f) * (1 - sm(466, 480, f)))
    for side in "RL":
        u, l = b[f"FK_UpperArm.{side}"]["rot"], b[f"FK_LowerArm.{side}"]["rot"]
        u[0] = lerp(u[0], -34, sp_w)
        l[0] = lerp(l[0], -78, sp_w)
        u[1] = lerp(u[1], 12 if side == "R" else -12, sp_w)
    b["UpTorso"]["rot"][0] -= 4 * sp_w
    kn = sm(KN_A, KN_B, f) * (1 - sm(KN_C, KN_D, f))
    lean = sm(KN_A + 6, KN_B + 8, f) * (1 - sm(KN_C - 6, KN_D - 10, f))
    if kn > 0:
        kneel = {"FK_UpperLeg.L": [-92, -42, 0], "FK_LowerLeg.L": [92, 0, 0], "FK_Foot.L": [0, 0, 0],
                 "FK_UpperLeg.R": [2, 0, 0], "FK_LowerLeg.R": [90, 0, 0], "FK_Foot.R": [90, 0, 0]}
        for k, r in kneel.items():
            cur = b[k]["rot"]
            for i in range(3):
                cur[i] = lerp(cur[i], r[i], kn)
        b["ROOT"]["loc"][2] = lerp(b["ROOT"]["loc"][2], -0.30, kn)
        b["ROOT"]["loc"][1] = lerp(b["ROOT"]["loc"][1], -0.06, kn * lean)
    b["TORSO"]["rot"][0] += 20 * lean
    b["UpTorso"]["rot"][0] += 28 * lean
    # pant after the run (shoulders heave)
    pant = sm(372, 380, f) * (1 - sm(440, 460, f))
    b["UpTorso"]["rot"][0] += 3 * pant * math.sin(f * 0.9)
    p, yw, tl = head_gaze(f)
    b["HEAD"] = {"rot": [p - 6 * min(w, 1), tl, yw]}
    return b, {"pos": [x, y, 0.0], "yaw": yaw}


# --------------------------------------------------------------- hand targets (world)
IK_BOAT = (48, 182)
IK_WAVE = (728, 879)


def boat_hold_pos(f):
    """Where the boat is while Milo holds it (world)."""
    x, y, yaw, _ = milo(f)
    fx, fy = facing(yaw)
    chest = (x + fx * 0.30, y + fy * 0.30, 1.0 + 0.025 * math.sin(f * 0.33))
    water = (LAUNCH[0], LAUNCH[1], 0.16)
    a = sm(124, 149, f)
    return tuple(lerp(chest[i], water[i], a) for i in range(3))


def hand_targets(f):
    """Returns (right_target, left_target, weight) or None."""
    x, y, yaw, _ = milo(f)
    rx, ry = right_vec(yaw)
    if IK_BOAT[0] <= f <= IK_BOAT[1]:
        wgt = sm(IK_BOAT[0], IK_BOAT[0] + 12, f) * (1 - sm(IK_BOAT[1] - 16, IK_BOAT[1], f))
        bp = boat_hold_pos(f)
        # after the release the hands lift away from the water
        away = sm(150, 172, f)
        fold = 0.025 * math.sin(f * 0.55) * (1 - sm(110, 125, f)) * sm(60, 70, f)
        d = 0.075 + fold
        up = 0.16 * away
        tr = (bp[0] + rx * d, bp[1] + ry * d, bp[2] + up)
        tl = (bp[0] - rx * d, bp[1] - ry * d, bp[2] + up)
        return tr, tl, wgt
    if IK_WAVE[0] <= f <= IK_WAVE[1]:
        wgt = sm(IK_WAVE[0], IK_WAVE[0] + 16, f)
        fx, fy = facing(yaw)
        sw = 0.10 * math.sin(f * 0.55)
        tr = (x + rx * (0.34 + sw) + fx * 0.12, y + ry * (0.34 + sw) + fy * 0.12, 1.72 + 0.05 * math.sin(f * 0.55 + 1.2))
        return tr, None, wgt
    return None


# --------------------------------------------------------------- frog + boat extras
FROG_HOME = (9.55, 1.38, 0.0)
JUMP = (460, 480)


def frog_state(f):
    """(x, y, z, rotz_deg, sx, sy, sz, visible)"""
    bx, by = boat_xy(f)
    land = (bx, by, 0.115)
    if f < 434:
        return FROG_HOME + (-150, 1, 1, 1, False)
    if f < JUMP[0]:
        sq = 1 - 0.28 * sm(452, JUMP[0], f)
        sc = sm(434, 441, f)
        return (FROG_HOME[0], FROG_HOME[1], FROG_HOME[2], -150, sc, sc, sc * sq, True)
    if f <= JUMP[1]:
        u = (f - JUMP[0]) / float(JUMP[1] - JUMP[0])
        ln = (DRAIN_X, 0.62, 0.115)
        p = [lerp(FROG_HOME[i], ln[i], u) for i in range(3)]
        p[2] += 0.55 * 4 * u * (1 - u)
        st = 1.2 - 0.3 * u
        return (p[0], p[1], p[2], lerp(-150, 0, sm(0, 1, u)), 1, 1, st, True)
    sq = 1 - 0.25 * (1 - sm(480, 488, f)) * (1 if f < 488 else 0)
    bob = 0.004 * math.sin(f * 0.35)
    return (bx, by, 0.115 + bob, 0, 1, 1, sq, True)


def key_frames():
    ks = list(range(0, END + 1, 3))
    ks += list(range(JUMP[0] - 3, JUMP[1] + 4))
    ks.append(END)
    return sorted(set(ks))
