"""Vector illustration kit (Manim/Cairo): lit courtroom, people, book of the Constitution, scales. No external assets."""
import numpy as np
from manim import *

INK = "#EAF0FF"; GOLD = "#F2C14E"; GOLD_D = "#B8862B"; WOOD1 = "#5B3A21"; WOOD2 = "#2E1A0E"; NAVY = "#0B1530"
SKIN = ["#C68642", "#A9683A", "#E0AC69", "#8D5524"]

def grad(m, c1, c2, direction=DOWN, opacity=1.0, stroke=0, stroke_color=None):
    m.set_fill(color=[c1, c2], opacity=opacity); m.set_sheen_direction(direction)
    m.set_stroke(color=stroke_color or c2, width=stroke, opacity=1 if stroke else 0); return m

def rrect(w, h, r=0.1, c1="#fff", c2=None, opacity=1.0, stroke=0, stroke_color=None, direction=DOWN):
    m = RoundedRectangle(width=w, height=h, corner_radius=min(r, w / 2, h / 2))
    return grad(m, c1, c2 or c1, direction, opacity, stroke, stroke_color)

def glow(radius, color, opacity=0.5, layers=7):
    """soft light: stacked translucent discs"""
    g = VGroup(*[Circle(radius=radius * (i + 1) / layers, stroke_width=0, fill_color=color, fill_opacity=opacity / layers * 1.6) for i in range(layers)])
    return g

def beam(top, bottom_l, bottom_r, color="#FFE9A8", opacity=0.22):
    p = Polygon(top, bottom_l, bottom_r, stroke_width=0)
    p.set_fill(color=[color, color], opacity=opacity); return p

# ───────────────────────── people ─────────────────────────
def person(kind="citizen", skin=0, height=2.6, facing=1):
    """front-view standing figure. kinds: citizen, woman, official, officer, judge"""
    s = SKIN[skin]; parts = VGroup()
    pal = {"citizen": ("#5B8DEF", "#2B4C9B", "#1d2a4f"), "woman": ("#E8590C", "#B23C00", "#3a2a24"),
           "official": ("#23272F", "#11141a", "#11141a"), "officer": ("#3E5C3A", "#2A4027", "#20281f"),
           "judge": ("#111118", "#05050a", "#05050a")}[kind]
    top1, top2, pants = pal
    # legs
    if kind == "woman":
        legs = VGroup(*[Rectangle(width=.2, height=.5).set_fill("#6b3a1f", 1).set_stroke(width=0) for _ in range(2)]).arrange(RIGHT, buff=.14).shift(DOWN * 1.15)
        parts.add(legs)
    else:
        legs = VGroup(*[grad(Rectangle(width=.3, height=1.1), pants, pants).set_stroke(width=0) for _ in range(2)]).arrange(RIGHT, buff=.06).shift(DOWN * 0.95)
        shoes = VGroup(*[Ellipse(width=.4, height=.16, fill_color="#0a0a0a", fill_opacity=1, stroke_width=0) for _ in range(2)]).arrange(RIGHT, buff=.0)
        for sh, lg in zip(shoes, legs): sh.next_to(lg, DOWN, buff=-.06)
        parts.add(legs, shoes)
    # torso
    long_robe = kind in ("judge",)
    th = 1.5 if not long_robe else 2.2
    torso = Polygon([-.55, .75, 0], [.55, .75, 0], [.45 if not long_robe else .62, -.75 if not long_robe else -1.4, 0], [-.45 if not long_robe else -.62, -.75 if not long_robe else -1.4, 0], stroke_width=0)
    grad(torso, top1, top2); torso.round_corners(0.12)
    parts.add(torso)
    if kind == "woman":     # saree pallu + border
        pallu = Polygon([-.55, .75, 0], [-.1, .75, 0], [.5, -.6, 0], [.2, -.75, 0], stroke_width=0); grad(pallu, "#FFB347", "#E8590C"); pallu.round_corners(.06)
        border = Line([-.1, .75, 0], [.5, -.6, 0], color=GOLD, stroke_width=4)
        parts.add(pallu, border)
    if kind == "official":  # white shirt V, tie, badge, lapels
        v = Polygon([-.18, .75, 0], [.18, .75, 0], [0, .1, 0], stroke_width=0).set_fill("#F5F5F5", 1)
        tie = Polygon([-.06, .55, 0], [.06, .55, 0], [.09, -.3, 0], [0, -.42, 0], [-.09, -.3, 0], stroke_width=0).set_fill("#C0392B", 1)
        badge = RoundedRectangle(width=.2, height=.13, corner_radius=.03, stroke_width=0, fill_color=GOLD, fill_opacity=1).move_to([.3, .35, 0])
        parts.add(v, tie, badge)
    if kind == "officer":   # uniform buttons, cap
        for y in (.4, .05, -.3): parts.add(Dot([0, y, 0], radius=.045, color=GOLD))
        parts.add(Rectangle(width=1.1, height=.09, stroke_width=0, fill_color=GOLD_D, fill_opacity=1).move_to([0, -.75, 0]))
    if kind == "judge":     # white bands
        for dx in (-.07, .07): parts.add(Polygon([dx - .045, .75, 0], [dx + .045, .75, 0], [dx + .045, .25, 0], [dx - .045, .25, 0], stroke_width=0).set_fill("#F5F5F5", 1))
    if kind == "citizen":   # kurta collar + pocket
        parts.add(Line([0, .75, 0], [0, .3, 0], color="#1d2a4f", stroke_width=3), RoundedRectangle(width=.2, height=.22, corner_radius=.04, stroke_width=2, stroke_color="#1d2a4f", fill_opacity=0).move_to([.27, -.05, 0]))
    # arms
    ac = top1 if kind != "official" else "#23272F"
    for sx in (-1, 1):
        arm = Line([sx * .55, .62, 0], [sx * .72, -.35, 0], color=ac, stroke_width=22, cap_style=CapStyleType.ROUND)
        hand = Dot([sx * .72, -.42, 0], radius=.1, color=s)
        parts.add(arm, hand)
    # neck + head
    neck = Rectangle(width=.2, height=.18, stroke_width=0, fill_color=s, fill_opacity=1).move_to([0, .85, 0])
    head = Circle(radius=.36).set_stroke(width=0); grad(head, s, s)
    head.set_fill(color=[s, interpolate_color(ManimColor(s), BLACK, .25).to_hex()], opacity=1); head.set_sheen_direction(RIGHT)
    head.move_to([0, 1.25, 0])
    hair_col = "#14100c"
    if kind == "woman":
        hair = Arc(radius=.38, start_angle=0, angle=PI, stroke_width=0).set_fill(hair_col, 1).move_to([0, 1.44, 0]); hair.add_line_to(hair.get_start())
        bun = Circle(radius=.14, stroke_width=0, fill_color=hair_col, fill_opacity=1).move_to([.0, 1.72, 0])
        bindi = Dot([0, 1.38, 0], radius=.03, color="#C0392B"); parts.add(neck, head, hair, bun, bindi)
    elif kind == "judge":
        hair = Arc(radius=.38, start_angle=0, angle=PI, stroke_width=0).set_fill("#D9D9D9", 1).move_to([0, 1.46, 0]); hair.add_line_to(hair.get_start()); parts.add(neck, head, hair)
    else:
        hair = Arc(radius=.37, start_angle=.1, angle=PI - .2, stroke_width=0).set_fill(hair_col, 1).move_to([0, 1.46, 0]); hair.add_line_to(hair.get_start()); parts.add(neck, head, hair)
        if kind == "officer":
            cap = VGroup(Rectangle(width=.8, height=.14, stroke_width=0).set_fill("#2A4027", 1).move_to([0, 1.58, 0]), Arc(radius=.4, start_angle=0, angle=PI, stroke_width=0).set_fill("#3E5C3A", 1).move_to([0, 1.7, 0]))
            parts.add(cap, Dot([0, 1.68, 0], radius=.05, color=GOLD))
    eyes = VGroup(*[Dot([dx, 1.27, 0], radius=.035, color="#1b1b1b") for dx in (-.13, .13)])
    smile = Arc(radius=.12, start_angle=-PI + .5, angle=PI - 1.0, stroke_width=2.5, color="#5a2a1a").move_to([0, 1.12, 0])
    parts.add(eyes, smile)
    parts.scale(height / 3.1)
    if facing < 0: parts.flip(UP)
    return parts

def shadow(w=1.3, h=.25, op=.35):
    return Ellipse(width=w, height=h, stroke_width=0, fill_color="#000000", fill_opacity=op)

# ───────────────────────── courtroom ─────────────────────────
def courtroom():
    """returns a VGroup (z-ordered) of a lit Indian-court style hall, centred at ORIGIN, ~14.2 x 8."""
    g = VGroup()
    wall = rrect(14.6, 5.2, 0, "#6A4326", "#2A170B"); wall.move_to(UP * 1.5); g.add(wall)
    for i in range(-7, 8):    # wood panelling
        p = rrect(1.6, 2.6, .05, "#7a4f2c", "#3a2412", stroke=2, stroke_color="#24140a").move_to([i * 1.9 * .85, .55, 0]); g.add(p)
    cornice = rrect(14.6, .35, 0, GOLD_D, "#6b4a12").move_to(UP * 2.0 + UP * 0.0); g.add(cornice)
    for x in (-5.2, 5.2):     # arched windows with daylight
        w = VGroup(RoundedRectangle(width=1.6, height=2.6, corner_radius=.8, stroke_width=4, stroke_color=GOLD_D, fill_color="#BFE3FF", fill_opacity=.9),
                   Line(UP * 1.3, DOWN * 1.3, color=GOLD_D, stroke_width=3), Line(LEFT * .8, RIGHT * .8, color=GOLD_D, stroke_width=3)).move_to([x, 2.8, 0]); g.add(w)
        g.add(beam(w.get_center() + DOWN * .6, w.get_center() + DOWN * 5.4 + LEFT * 1.6 * np.sign(x), w.get_center() + DOWN * 5.4 + RIGHT * 1.6 * -np.sign(x) * -1 + RIGHT * 1.9 * np.sign(x), opacity=.12))
    for x in (-3.4, 3.4):     # pillars
        pil = rrect(.55, 5.4, .06, "#d9c9a8", "#8c7a58", direction=RIGHT).move_to([x, 1.5, 0]); cap = rrect(.8, .3, .04, GOLD_D, "#6b4a12").move_to([x, 4.1, 0]); g.add(pil, cap)
    # emblem plaque behind the judge
    plaque = Circle(radius=1.0, stroke_width=6, stroke_color=GOLD, fill_color="#14213d", fill_opacity=1).move_to(UP * 2.6); g.add(plaque)
    sp = VGroup(*[Line(ORIGIN, .78 * (np.cos(a) * RIGHT + np.sin(a) * UP), color=GOLD, stroke_width=2) for a in np.arange(0, TAU, TAU / 24)]).move_to(plaque); g.add(sp, Circle(radius=.78, color=GOLD, stroke_width=3).move_to(plaque), Dot(plaque.get_center(), radius=.07, color=GOLD))
    # floor with converging planks
    floor = Polygon([-7.4, -1.0, 0], [7.4, -1.0, 0], [8.0, -4.2, 0], [-8.0, -4.2, 0], stroke_width=0); grad(floor, "#4a2b14", "#1b0e06"); g.add(floor)
    for x in np.linspace(-7.4, 7.4, 17): g.add(Line([x, -1.0, 0], [x * 1.55, -4.2, 0], color="#2a170b", stroke_width=2, stroke_opacity=.7))
    for y in (-1.5, -2.2, -3.1): g.add(Line([-8, y, 0], [8, y, 0], color="#2a170b", stroke_width=2, stroke_opacity=.6))
    carpet = Polygon([-1.5, -1.0, 0], [1.5, -1.0, 0], [2.9, -4.2, 0], [-2.9, -4.2, 0], stroke_width=0); grad(carpet, "#7B1E2B", "#4a0f18"); g.add(carpet)
    # judge's bench (raised) + judge + gavel
    bench = VGroup(rrect(5.2, 1.5, .08, "#6b4226", "#2e1a0e", stroke=3, stroke_color="#1a0f07"), rrect(5.6, .22, .05, "#8a5a33", "#5b3a21"))
    bench[1].next_to(bench[0], UP, buff=-0.02); bench.move_to(DOWN * .05 + UP * .0).shift(DOWN * .0)
    for i in range(-2, 3): bench.add(rrect(.8, 1.1, .05, "#7a4f2c", "#3a2412", stroke=2, stroke_color="#1a0f07").move_to(bench[0].get_center() + RIGHT * i * 1.0))
    judge = person("judge", skin=2, height=1.9).move_to(UP * 1.35)
    g.add(judge, bench)      # bench in front of judge
    g.add(RoundedRectangle(width=.5, height=.22, corner_radius=.05, stroke_width=0, fill_color="#8a5a33", fill_opacity=1).move_to(bench[1].get_top() + UP * .12 + RIGHT * 1.5),
          Line(bench[1].get_top() + UP * .12 + RIGHT * 1.5, bench[1].get_top() + UP * .38 + RIGHT * 1.9, color="#5b3a21", stroke_width=6))
    # flags
    for x, cols in ((-6.95, ["#FF9933", "#FFFFFF", "#138808"]), ):
        pole = Line(UP * 4, DOWN * .5, color="#c9c9c9", stroke_width=5).move_to([x, 1.8, 0]); g.add(pole)
        for i, c in enumerate(cols): g.add(Rectangle(width=1.5, height=.3, stroke_width=0, fill_color=c, fill_opacity=1).move_to([x + .75, 3.45 - i * .3, 0]))
        g.add(Circle(radius=.11, stroke_width=1.5, stroke_color="#1f3fbf", fill_opacity=0).move_to([x + .75, 3.15, 0]))
    # foreground railing
    rail = VGroup(rrect(15, .22, .05, "#8a5a33", "#4a2b14").move_to(DOWN * 3.45), *[rrect(.18, .7, .04, "#6b4226", "#2e1a0e").move_to([x, -3.85, 0]) for x in np.linspace(-7, 7, 22)]); g.add(rail)
    return g

def vignette(strength=.55):
    v = VGroup(*[Rectangle(width=15 + i * .4, height=8.5 + i * .3, stroke_width=26, stroke_color=BLACK, stroke_opacity=strength / 4 * (1 - i / 5), fill_opacity=0) for i in range(5)]); return v

# ───────────────────────── Constitution book ─────────────────────────
def chakra(r=1.0, color="#2F6BFF", sw=3):
    ring = Circle(radius=r, color=color, stroke_width=sw * 2); hub = Dot(radius=r * .1, color=color)
    sp = VGroup(*[Line(ORIGIN, r * (np.cos(a) * RIGHT + np.sin(a) * UP), color=color, stroke_width=sw) for a in np.arange(0, TAU, TAU / 24)])
    return VGroup(ring, sp, hub)

def constitution_book(w=3.4, h=4.6):
    """closed book: navy leather, gold border, embossed emblem, spine bands, page edge"""
    pages = rrect(w * .96, h * .98, .05, "#F4E9CC", "#CDBB90", direction=RIGHT).shift(RIGHT * .09 + DOWN * .05)
    cover = rrect(w, h, .1, "#16296B", "#0A1740", stroke=4, stroke_color=GOLD_D)
    frame = RoundedRectangle(width=w - .4, height=h - .4, corner_radius=.06, stroke_color=GOLD, stroke_width=3, fill_opacity=0)
    frame2 = RoundedRectangle(width=w - .55, height=h - .55, corner_radius=.05, stroke_color=GOLD_D, stroke_width=1.5, fill_opacity=0)
    spine = rrect(.28, h, .05, "#0a1440", "#050b24")  .move_to(cover.get_left() + RIGHT * .14)
    bands = VGroup(*[Rectangle(width=.28, height=.08, stroke_width=0, fill_color=GOLD, fill_opacity=1).move_to(spine.get_center() + UP * y) for y in (-1.6, -.9, .9, 1.6)])
    em = chakra(.62, GOLD, 2).shift(UP * .6)
    title = Text("THE CONSTITUTION", font="Noto Sans", font_size=26, color=GOLD, weight=BOLD); sub = Text("OF INDIA", font="Noto Sans", font_size=26, color=GOLD, weight=BOLD)
    t = VGroup(title, sub).arrange(DOWN, buff=.12).move_to(DOWN * 0.55)
    if t.width > w - .7: t.scale((w - .7) / t.width)
    orn = VGroup(Line(LEFT * .8, RIGHT * .8, color=GOLD, stroke_width=2), Dot(radius=.05, color=GOLD)).arrange(ORIGIN).move_to(DOWN * 1.25 + t.get_center() * 0)
    return VGroup(pages, cover, frame, frame2, spine, bands, em, t, orn)

def scales(w=3.0):
    pil = Line(DOWN * 1.2, UP * .9, color=GOLD, stroke_width=9); base = rrect(1.2, .22, .08, GOLD, GOLD_D).move_to(DOWN * 1.3)
    beam_ = Line(LEFT * w / 2, RIGHT * w / 2, color=GOLD, stroke_width=8).move_to(UP * .9)
    pans = VGroup()
    for sx in (-1, 1):
        pt = np.array([sx * w / 2, .9, 0]); a = pt + np.array([-.7, -1.1, 0]); b = pt + np.array([.7, -1.1, 0])
        dish = Arc(radius=.8, start_angle=PI * 1.15, angle=PI * .7, color=GOLD, stroke_width=7).move_arc_center_to(pt + DOWN * .45)
        pans.add(Line(pt, a, color=GOLD, stroke_width=2.5), Line(pt, b, color=GOLD, stroke_width=2.5), dish)
    return VGroup(pil, base, beam_, pans, Dot(UP * .9, radius=.1, color=GOLD))
