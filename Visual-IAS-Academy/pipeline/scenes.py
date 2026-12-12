"""Stage 3: Manim animation, timed to the voiceover (build/audio/timeline.json). Devanagari via Pango + Noto Sans Devanagari."""
import json, os
import numpy as np
from manim import *

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TL = json.load(open(os.path.join(ROOT, "build/audio/timeline.json")))
START = {s["id"]: s["start"] for s in TL["scenes"]}
END = {s["id"]: s["start"] + s["dur"] for s in TL["scenes"]}
HI, EN = "Noto Sans Devanagari", "Noto Sans"
NAVY, GOLD, TEAL, SAFF, GREEN, INK = "#0B1530", "#F2C14E", "#3FD0C9", "#FF9933", "#138808", "#EAF0FF"

def hi(s, size=48, color=INK, weight=NORMAL): return Text(s, font=HI, font_size=size, color=color, weight=weight)
def en(s, size=40, color=INK, weight=NORMAL): return Text(s, font=EN, font_size=size, color=color, weight=weight)

def person(color, scale=1.0):
    head = Circle(radius=0.28, color=color, fill_opacity=1, stroke_width=0)
    body = Sector(radius=0.55, angle=PI, start_angle=0, color=color, fill_opacity=1, stroke_width=0).next_to(head, DOWN, buff=0.05)
    return VGroup(head, body).scale(scale)

def chakra(r=1.2, color="#2F6BFF"):
    ring = Circle(radius=r, color=color, stroke_width=8)
    hub = Circle(radius=r * 0.12, color=color, fill_opacity=1, stroke_width=0)
    spokes = VGroup(*[Line(ORIGIN, r * (np.cos(a) * RIGHT + np.sin(a) * UP), color=color, stroke_width=3)
                      for a in np.arange(0, TAU, TAU / 24)])
    return VGroup(ring, spokes, hub)

class Article14(Scene):
    def pad(self, until):
        self.wait(max(0.01, until - self.renderer.time))

    def construct(self):
        self.camera.background_color = NAVY
        glow = VGroup(*[Circle(radius=r, stroke_width=0, fill_color=c, fill_opacity=o).shift(p)
                        for r, c, o, p in [(5.5, "#1B2F6B", .35, 4 * LEFT + 2 * UP), (4.5, "#173C5C", .30, 5 * RIGHT + 2 * DOWN)]])
        self.add(glow)
        # accent tricolour strip
        strip = VGroup(*[Rectangle(width=14.2 / 3, height=0.09, stroke_width=0, fill_opacity=1, fill_color=c) for c in (SAFF, WHITE, GREEN)]).arrange(RIGHT, buff=0).to_edge(UP, buff=0)
        self.add(strip)
        self.s_intro(); self.s_text(); self.s_law(); self.s_protect(); self.s_outro()

    # 1 -------------------------------------------------------------
    def s_intro(self):
        ch = chakra().shift(3.6 * LEFT + 0.3 * UP)
        t1 = hi("अनुच्छेद 14", 96, GOLD, BOLD); t2 = en("Article 14", 64, INK, BOLD)
        t3 = en("Right to Equality", 40, TEAL)
        txt = VGroup(t1, t2, t3).arrange(DOWN, aligned_edge=LEFT, buff=0.3).shift(1.6 * RIGHT + 0.3 * UP)
        self.play(Create(ch[0]), run_time=0.8)
        self.play(AnimationGroup(Create(ch[1], lag_ratio=0.03), FadeIn(ch[2], scale=0.3), lag_ratio=0.2), run_time=1.0)
        self.play(ch.animate.rotate(PI / 12), Write(t1), run_time=1.0)
        self.play(FadeIn(t2, shift=UP * .3), FadeIn(t3, shift=UP * .3), ch.animate.rotate(PI / 12), run_time=0.8)
        self.pad(END["intro"] - 0.45)
        self.intro_grp = VGroup(ch, t1, t2, t3)
        self.play(FadeOut(self.intro_grp, shift=LEFT * .5), run_time=0.45)

    # 2 -------------------------------------------------------------
    def s_text(self):
        card = RoundedRectangle(width=11.4, height=4.5, corner_radius=0.3, stroke_color=GOLD, stroke_width=3, fill_color="#101E45", fill_opacity=.95).shift(0.2 * UP)
        head = en("Article 14 · Constitution of India", 30, GOLD, BOLD).move_to(card.get_top() + DOWN * 0.5)
        l1 = en("The State shall not deny to any person", 40)
        l2 = en("equality before the law", 46, GOLD, BOLD)
        l3 = en("or", 34, "#9FB0D8")
        l4 = en("the equal protection of the laws", 46, TEAL, BOLD)
        body = VGroup(l1, l2, l3, l4).arrange(DOWN, buff=0.22).move_to(card.get_center() + DOWN * 0.45)
        self.play(FadeIn(card, scale=.96), Write(head), run_time=0.8)
        self.play(Write(l1), run_time=1.0)
        self.play(Write(l2), run_time=1.1)
        self.play(FadeIn(l3), Write(l4), run_time=1.2)
        self.play(Circumscribe(l2, color=GOLD, run_time=0.9), Circumscribe(l4, color=TEAL, run_time=0.9))
        self.pad(END["text"] - 0.45)
        self.play(FadeOut(VGroup(card, head, body)), run_time=0.45)

    # 3 -------------------------------------------------------------
    def s_law(self):
        pillar = Line(DOWN * 2.1, UP * 1.3, color=GOLD, stroke_width=10)
        base = RoundedRectangle(width=2.6, height=0.28, corner_radius=0.1, fill_color=GOLD, fill_opacity=1, stroke_width=0).move_to(DOWN * 2.2)
        beam = Line(LEFT * 3.4, RIGHT * 3.4, color=GOLD, stroke_width=10).move_to(UP * 1.3)
        def pan(x, who, col, label):
            hang = Dot(ORIGIN, radius=0.001)
            dish = Arc(radius=1.0, start_angle=PI * 1.1, angle=PI * 0.8, color=GOLD, stroke_width=8).shift(DOWN * 1.1)
            a, b = dish.get_start(), dish.get_end()
            cords = VGroup(Line(ORIGIN, a, color=GOLD, stroke_width=3), Line(ORIGIN, b, color=GOLD, stroke_width=3))
            p = person(col, 0.8); p.move_to(a * 0.0 + (a + b) / 2 + UP * 0.55)
            lab = en(label, 28, col, BOLD).move_to(DOWN * 2.4)
            return VGroup(hang, cords, dish, p, lab)
        L = pan(0, "pm", SAFF, "Prime Minister"); R = pan(0, "cit", TEAL, "Citizen")
        L.shift(beam.get_left()); R.shift(beam.get_right())
        VGroup(pillar, base, beam, L, R).shift(UP * 0.3)
        scale = VGroup(pillar, base, beam, L, R)
        title = en("Equality before Law", 44, GOLD, BOLD).to_edge(UP, buff=0.5)
        self.play(FadeIn(title, shift=DOWN * .3), Create(pillar), FadeIn(base), run_time=0.8)
        self.play(Create(beam), run_time=0.5)
        self.play(FadeIn(L, shift=DOWN * .4), FadeIn(R, shift=DOWN * .4), run_time=0.8)
        # tilt and settle to balance
        self.play(Rotate(VGroup(beam, L, R), angle=0.18, about_point=beam.get_center(), rate_func=there_and_back_with_pause, run_time=1.2))
        eq = en("SAME LAW  =  SAME RULES", 36, INK, BOLD).move_to(DOWN * 2.65)
        self.play(Write(eq), run_time=1.0)
        self.pad(END["law"] - 0.45)
        self.play(FadeOut(VGroup(scale, title, eq)), run_time=0.45)

    # 4 -------------------------------------------------------------
    def s_protect(self):
        title = en("Equal Protection of the Laws", 44, TEAL, BOLD).to_edge(UP, buff=0.5)
        def col(x, ppl, label, color):
            people = VGroup(*[person(color, 0.55) for _ in range(ppl)]).arrange(RIGHT, buff=0.25)
            box = SurroundingRectangle(people, color=color, buff=0.3, corner_radius=0.2)
            return VGroup(box, people, en(label, 28, color, BOLD).next_to(box, UP, buff=0.2)).move_to(x * RIGHT + 0.5 * UP)
        a = col(-3.6, 3, "Like circumstances", SAFF); b = col(3.6, 3, "Like treatment", GREEN)
        arrow = Arrow(a.get_right(), b.get_left(), color=INK, buff=0.3, stroke_width=6)
        tag = RoundedRectangle(width=8.6, height=0.9, corner_radius=0.3, stroke_color=GOLD, fill_color="#16264F", fill_opacity=1).move_to(DOWN * 1.8)
        tx = en("Reasonable Classification allowed", 34, GOLD, BOLD).move_to(tag)
        tick = VGroup(Line(ORIGIN, DR * .25 + DOWN * .0, color=GREEN, stroke_width=8), Line(DR * .25, UR * .5 + DR * .1, color=GREEN, stroke_width=8))
        tick = VMobject(color=GREEN, stroke_width=10).set_points_as_corners([LEFT * .25, DOWN * .2 + LEFT * .05, RIGHT * .3 + UP * .3]).next_to(tag, LEFT, buff=0.3)
        self.play(FadeIn(title, shift=DOWN * .3), run_time=0.6)
        self.play(FadeIn(a, shift=RIGHT * .4), run_time=0.8)
        self.play(GrowArrow(arrow), FadeIn(b, shift=LEFT * .4), run_time=1.0)
        self.play(FadeIn(tag, scale=.9), Write(tx), Create(tick), run_time=1.2)
        self.pad(END["protect"] - 0.45)
        self.play(FadeOut(VGroup(title, a, b, arrow, tag, tx, tick)), run_time=0.45)

    # 5 -------------------------------------------------------------
    def s_outro(self):
        outer = Circle(radius=2.3, color=TEAL, stroke_width=6, fill_color=TEAL, fill_opacity=.08).shift(UP * .35)
        inner = Circle(radius=1.15, color=GOLD, stroke_width=6, fill_color=GOLD, fill_opacity=.12).move_to(outer)
        dots = VGroup(*[person(INK, 0.32).move_to(outer.get_center() + r * (np.cos(a) * RIGHT + np.sin(a) * UP))
                        for r, a in [(1.75, k * TAU / 9) for k in range(9)] + [(0.55, k * TAU / 4 + .4) for k in range(4)]])
        l_out = en("Every Person", 44, TEAL, BOLD).next_to(outer, RIGHT, buff=0.5).shift(UP * .5)
        l_in = en("Citizens", 34, GOLD, BOLD).next_to(inner, RIGHT, buff=0.0)
        note = en("Not only Citizens!", 40, INK, BOLD)
        grp = VGroup(l_out, note).arrange(DOWN, aligned_edge=LEFT, buff=0.3).next_to(outer, RIGHT, buff=0.7)
        self.play(GrowFromCenter(outer), run_time=0.8)
        self.play(LaggedStart(*[FadeIn(d, scale=.3) for d in dots], lag_ratio=0.06), run_time=1.1)
        self.play(GrowFromCenter(inner), Write(grp[0]), run_time=1.0)
        self.play(Write(grp[1]), Indicate(outer, color=TEAL, scale_factor=1.04), run_time=1.0)
        self.pad(TL["total"] - 0.001)
