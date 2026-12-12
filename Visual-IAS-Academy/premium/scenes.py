"""Premium 30 s Article 14 explainer (Manim, Cairo, 1920x1080@30). Timed from build/premium/timeline.json
(sentence start/end of the REAL narration; regenerate with premium/make_voice.py, then premium/build.py)."""
import json, os, sys
import numpy as np
from manim import *
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from art import *

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TL = json.load(open(os.environ.get("PREMIUM_TIMELINE") or os.path.join(ROOT, "build/premium/timeline.json")))
S = TL["sentences"]; TOTAL = TL["total"]
B = [s["start"] for s in S] + [TOTAL]                     # scene windows = sentence boundaries
EN = lambda s, size=40, color=INK, weight=NORMAL: Text(s, font="Noto Sans", font_size=size, color=color, weight=weight)

class Article14Premium(MovingCameraScene):
    def pad(self, until): self.wait(max(0.001, until - self.renderer.time))
    def run(self, anims, rt): self.play(*anims, run_time=max(0.05, rt * .84))

    def construct(self):
        self.camera.background_color = NAVY
        bg = rrect(16, 9, 0, "#0f2152", "#050a1c", direction=DOWN); bg.set_z_index(-10)
        halo = glow(6, "#2b4fa8", .35).move_to(UP * 1.5 + LEFT * 2); halo.set_z_index(-9)
        self.add(bg, halo); self.base = [bg, halo]
        self.dust = VGroup(*[Dot(radius=0.02 + 0.02 * np.random.rand(), color=GOLD, fill_opacity=.5 * np.random.rand() + .15).move_to([np.random.uniform(-7, 7), np.random.uniform(-4, 4), 0]) for _ in range(60)]); self.dust.set_z_index(-8)
        self.add(self.dust)
        self.dust.add_updater(lambda m, dt: m.shift(UP * dt * .12))      # drifting golden dust, always alive
        np.random.seed(14)
        for i, fn in enumerate((self.s1, self.s2, self.s3, self.s4, self.s5)):
            fn(); print(f'SCENE {i+1} ended at {self.renderer.time:.2f}s (window ends {B[i+1]:.2f}s)')

    def flash(self, rt=.5):
        f = Rectangle(width=16, height=9, stroke_width=0, fill_color=GOLD, fill_opacity=0).set_z_index(50); self.add(f)
        self.play(f.animate.set_fill(opacity=.55), run_time=rt * .4, rate_func=rush_into); self.play(f.animate.set_fill(opacity=0), run_time=rt * .6, rate_func=rush_from); self.remove(f)

    def out(self, group, rt=.6):
        self.play(self.camera.frame.animate.scale(.85), FadeOut(group, scale=1.12), run_time=rt, rate_func=rush_into)
        self.camera.frame.restore() if False else (self.camera.frame.set(width=config.frame_width), self.camera.frame.move_to(ORIGIN))

    # ── 1  title: the book rises, camera pushes in ─────────────────────────────────────────────────────────────
    def s1(self):
        a, b = B[0], B[1]; D = b - a - .6
        f = self.camera.frame; f.save_state()
        book = constitution_book().scale(1.0).shift(DOWN * 7).rotate(-.15)
        rays = VGroup(*[beam(ORIGIN, 8 * (np.cos(t) * RIGHT + np.sin(t) * UP), 8 * (np.cos(t + .09) * RIGHT + np.sin(t + .09) * UP), GOLD, .07) for t in np.linspace(0, TAU, 16, endpoint=False)]).shift(LEFT * 3.9 + UP * .2).set_z_index(-5)
        em_glow = glow(3.2, GOLD, .35).move_to(LEFT * 3.9 + UP * .2).set_z_index(-6)
        title = EN("Indian Constitution", 50, INK, BOLD); art14 = EN("ARTICLE 14", 78, GOLD, BOLD); tag = EN("Right to Equality", 34, "#3FD0C9")
        txt = VGroup(title, art14, tag).arrange(DOWN, aligned_edge=LEFT, buff=.26).move_to(RIGHT * 2.9 + UP * .35)
        bar = Line(txt.get_left() + DOWN * 1.55, txt.get_left() + DOWN * 1.55 + RIGHT * 4.2, color=GOLD, stroke_width=4)
        book.move_to(LEFT * 3.9 + DOWN * 7)
        self.add(em_glow, rays)
        self.run([book.animate.move_to(LEFT * 3.9 + UP * .1).rotate(.15), FadeIn(em_glow), FadeIn(rays)], D * .28)
        rot = book[6]; self.run([Rotate(rot, angle=PI / 2, about_point=rot.get_center(), rate_func=smooth), f.animate.scale(.95)], D * .22)
        self.run([Write(title), FadeIn(art14, shift=UP * .3)], D * .22)
        self.run([FadeIn(tag, shift=UP * .2), Create(bar), f.animate.scale(.97)], D * .14)
        self.pad(b - .55)
        self.s1_group = VGroup(book, em_glow, rays, txt, bar)
        self.play(f.animate.scale(.85).move_to(LEFT * 3.2), FadeOut(txt), FadeOut(bar), FadeOut(rays), FadeOut(em_glow), run_time=.5)
        self.clear_between(keep=(book,)); self.bookmob = book

    # ── 2  the book opens on Article 14 ───────────────────────────────────────────────────────────────────────
    def s2(self):
        a, b = B[1], B[2]; D = b - a - 1.0; f = self.camera.frame
        book = self.bookmob; self.flash(.4)
        page_w, page_h = 7.2, 5.6
        left_p = rrect(page_w, page_h, .08, "#F4E9CC", "#D8C79B", direction=RIGHT).move_to(LEFT * 3.7 + UP * .2)
        right_p = rrect(page_w, page_h, .08, "#FBF3DC", "#E6D5A8", direction=LEFT).move_to(RIGHT * 3.7 + UP * .2)
        gutter = Line(UP * (page_h / 2 + .2), DOWN * (page_h / 2 - .2), color="#B79F63", stroke_width=3).move_to(UP * .2)
        spreadbg = rrect(15.2, 6.3, .15, "#16296B", "#0A1740", stroke=4, stroke_color=GOLD_D).move_to(UP * .2)
        f.set(width=config.frame_width).move_to(ORIGIN)
        self.add(spreadbg, left_p, right_p, gutter); [m.set_opacity(0) for m in (spreadbg, left_p, right_p, gutter)]
        self.play(FadeOut(book, scale=1.4), spreadbg.animate.set_opacity(1), left_p.animate.set_opacity(1), right_p.animate.set_opacity(1), gutter.animate.set_opacity(1), run_time=D * .16)
        ink = "#2b1d0e"
        part = Text("PART III · FUNDAMENTAL RIGHTS", font="Noto Sans", font_size=18, color="#8a6a2b", weight=BOLD).move_to(left_p.get_top() + DOWN * .5)
        art = Text("14", font="Noto Serif", font_size=150, color="#8a1c1c", weight=BOLD).move_to(left_p.get_center() + UP * .3)
        a14 = Text("Equality before law", font="Noto Sans", font_size=34, color=ink, weight=BOLD).next_to(art, DOWN, buff=.3)
        bl = VGroup(*[Line(LEFT * 2.6, RIGHT * (2.6 - .4 * (i % 3)), color="#b9a47a", stroke_width=2).move_to(left_p.get_center() + DOWN * (1.9 + .22 * i)) for i in range(4)])
        self.run([FadeIn(part, shift=DOWN * .2), GrowFromCenter(art), f.animate.scale(.96)], D * .2)
        self.run([Write(a14), Create(bl, lag_ratio=.3)], D * .12)
        t1 = EN("The State shall not deny to any person", 30, ink, NORMAL); t2 = EN("EQUALITY BEFORE LAW", 40, "#8a1c1c", BOLD); t3 = EN("or", 28, "#6b5a3a"); t4 = EN("EQUAL PROTECTION OF THE LAWS", 36, "#0b5d6b", BOLD)
        col = VGroup(t1, t2, t3, t4).arrange(DOWN, buff=.35).move_to(right_p.get_center() + UP * .15)
        if col.width > page_w - .8: col.scale((page_w - .8) / col.width)
        h1 = Rectangle(width=t2.width + .3, height=t2.height + .25, stroke_width=0, fill_color=GOLD, fill_opacity=.45).move_to(t2).set_z_index(-1)
        h2 = Rectangle(width=t4.width + .3, height=t4.height + .25, stroke_width=0, fill_color="#3FD0C9", fill_opacity=.35).move_to(t4).set_z_index(-1)
        self.run([f.animate.shift(RIGHT * .6), Write(t1)], D * .12)
        self.run([Write(t2), GrowFromEdge(h1, LEFT)], D * .15)
        self.run([FadeIn(t3)], D * .04)
        self.run([Write(t4), GrowFromEdge(h2, LEFT)], D * .15)
        self.pad(b - .6)
        self.s2_group = VGroup(spreadbg, left_p, right_p, gutter, part, art, a14, bl, t1, t2, t3, t4, h1, h2)
        self.run([f.animate.scale(.8).move_to(ORIGIN), FadeOut(self.s2_group, scale=1.2)], .6)
        self.clear_between(); f.set(width=config.frame_width).move_to(ORIGIN)

    # ── 3  the courtroom: citizen and official, equal before the law ─────────────────────────────────────────────
    def s3(self):
        a, b = B[2], B[3]; D = b - a - 1.0; f = self.camera.frame
        room = courtroom(); lights = VGroup(glow(4.2, "#FFE7A3", .32).move_to(UP * 1.7)); vg = vignette(.6)
        self.flash(.4)
        f.set(width=config.frame_width * 1.15).move_to(UP * .4)
        self.add(room, lights, vg); room.set_z_index(0); lights.set_z_index(3); vg.set_z_index(30)
        self.play(FadeIn(room), FadeIn(lights), run_time=D * .1)
        cit = person("citizen", skin=1, height=2.7).move_to(LEFT * 7.5 + DOWN * 1.95); off = person("official", skin=0, height=2.7).move_to(RIGHT * 7.5 + DOWN * 1.95)
        sh1, sh2 = shadow(), shadow(); sh1.move_to(LEFT * 7.5 + DOWN * 3.4); sh2.move_to(RIGHT * 7.5 + DOWN * 3.4)
        for m in (cit, off, sh1, sh2): m.set_z_index(10)
        self.add(sh1, sh2, cit, off)
        walk = lambda p, s, x: AnimationGroup(p.animate(rate_func=linear).move_to([x, -1.95, 0]), s.animate(rate_func=linear).move_to([x, -3.4, 0]))
        self.play(self.camera.frame.animate.move_to(UP * .1).set(width=config.frame_width * .95), walk(cit, sh1, -3.0), walk(off, sh2, 3.0), run_time=D * .24, rate_func=smooth)
        self.play(*[p.animate.shift(UP * .06) for p in (cit, off)], run_time=.1); self.play(*[p.animate.shift(DOWN * .06) for p in (cit, off)], run_time=.1)
        tag1 = VGroup(rrect(2.7, .55, .15, "#1d2a4f", "#0f1630", stroke=2, stroke_color="#5B8DEF"), EN("Ordinary Citizen", 22, INK, BOLD)); tag1[1].move_to(tag1[0]); tag1.next_to(cit, UP, buff=.12).set_z_index(12)
        tag2 = VGroup(rrect(3.0, .55, .15, "#2a1a1a", "#150c0c", stroke=2, stroke_color="#C0392B"), EN("Senior Official", 22, INK, BOLD)); tag2[1].move_to(tag2[0]); tag2.next_to(off, UP, buff=.12).set_z_index(12)
        self.run([FadeIn(tag1, shift=UP * .2), FadeIn(tag2, shift=UP * .2), self.camera.frame.animate.move_to(LEFT * 1.2 + UP * .1).scale(.9)], D * .14)
        sc = scales(3.0).move_to(UP * .35).set_z_index(14); sc_glow = glow(1.8, GOLD, .5).move_to(sc[2].get_center()).set_z_index(13)
        self.run([FadeIn(sc, shift=DOWN * 1.6), FadeIn(sc_glow), self.camera.frame.animate.move_to(UP * .2).set(width=config.frame_width * .92)], D * .16)
        tilt = VGroup(sc[2], sc[3]); self.play(Rotate(tilt, angle=.2, about_point=sc[2].get_center(), rate_func=there_and_back_with_pause), run_time=D * .12)
        head = EN("EQUAL IN THE EYES OF THE LAW", 38, GOLD, BOLD).to_edge(UP, buff=.45).set_z_index(40)
        back = rrect(head.width + .8, head.height + .4, .2, "#0B1530", "#0B1530", opacity=.8).move_to(head).set_z_index(39)
        self.run([FadeIn(back), Write(head), self.camera.frame.animate.move_to(ORIGIN).set(width=config.frame_width)], D * .14)
        self.pad(b - .55)
        self.s3_group = VGroup(room, lights, vg, cit, off, sh1, sh2, tag1, tag2, sc, sc_glow, head, back)
        self.run([FadeOut(self.s3_group, scale=1.1), self.camera.frame.animate.scale(.9)], .55)
        self.clear_between(); f.set(width=config.frame_width).move_to(ORIGIN)

    # ── 4  reasonable classification ────────────────────────────────────────────────────────────────────────────
    def s4(self):
        a, b = B[3], B[4]; D = b - a - 1.0; f = self.camera.frame
        title = EN("Reasonable Classification", 52, GOLD, BOLD).to_edge(UP, buff=.5)
        panel = lambda c: rrect(6.0, 4.1, .25, "#142659", "#0b1637", stroke=3, stroke_color=c)
        pl, pr = panel("#5B8DEF").move_to(LEFT * 3.45 + UP * .35), panel("#3FD0C9").move_to(RIGHT * 3.45 + UP * .35)
        lhead = EN("Same situation → same treatment", 21, "#9DB8FF", BOLD).move_to(pl.get_top() + DOWN * .42); rhead = EN("Different situation → fair distinction", 21, "#7FE8E2", BOLD).move_to(pr.get_top() + DOWN * .42)
        pcs = VGroup(*[person(k, skin=i % 4, height=1.9) for i, k in enumerate(["citizen", "woman", "official"])]).arrange(RIGHT, buff=.45).move_to(pl.get_center() + DOWN * .35)
        kinds = [("woman", .0), ("citizen", .0), ("officer", .0)]
        pcs2 = VGroup(person("officer", skin=3, height=1.9), person("woman", skin=2, height=1.5), person("citizen", skin=0, height=1.2)).arrange(RIGHT, buff=.5, aligned_edge=DOWN).move_to(pr.get_center() + DOWN * .4)
        eqs = VGroup(*[EN("=", 38, GOLD, BOLD).move_to((pcs[i].get_center() + pcs[i + 1].get_center()) / 2 + UP * 1.3) for i in range(2)])
        tick = lambda c, at: VMobject(color=c, stroke_width=10).set_points_as_corners([LEFT * .3, DOWN * .22 + LEFT * .08, RIGHT * .38 + UP * .34]).move_to(at)
        chips = VGroup(*[VGroup(rrect(3.0, .55, .27, "#0b3b3b", "#0b3b3b", stroke=2, stroke_color="#3FD0C9"), EN(t, 20, INK, BOLD)) for t in ("Intelligible differentia", "Rational nexus")])
        for c in chips: c[1].move_to(c[0])
        chips.arrange(RIGHT, buff=.5).move_to(DOWN * 2.3)
        verdict = VGroup(rrect(5.6, .75, .2, "#133d1f", "#0b2412", stroke=3, stroke_color="#3CCB6A"), EN("Reasonable  ✓  Allowed", 28, "#7CF3A0", BOLD)); verdict[1].move_to(verdict[0]); verdict.move_to(DOWN * 2.3)
        self.flash(.4)
        self.run([FadeIn(title, shift=DOWN * .3), FadeIn(pl, shift=RIGHT * .5), FadeIn(pr, shift=LEFT * .5)], D * .16)
        self.run([FadeIn(lhead), LaggedStart(*[FadeIn(p, shift=UP * .3) for p in pcs], lag_ratio=.25), f.animate.scale(.97)], D * .2)
        self.run([FadeIn(e) for e in eqs] + [Create(tick("#3CCB6A", pl.get_corner(DR) + LEFT * .6 + UP * .55))], D * .1)
        self.run([FadeIn(rhead), LaggedStart(*[FadeIn(p, shift=UP * .3) for p in pcs2], lag_ratio=.25), f.animate.scale(.99)], D * .2)
        self.run([f.animate.move_to(ORIGIN).set(width=config.frame_width), LaggedStart(*[FadeIn(c, shift=UP * .2) for c in chips], lag_ratio=.4)], D * .14)
        self.run([FadeOut(chips, shift=UP * .2), FadeIn(verdict, shift=UP * .2)], D * .12)
        self.pad(b - .55)
        self.fade_all(.55)

    def fade_all(self, rt=.55, keep=()):
        mobs = [m for m in self.mobjects if m not in self.base and m is not self.dust and m not in keep]
        if mobs: self.play(FadeOut(Group(*mobs), scale=1.1), run_time=rt)
        self.clear_between(keep)

    def clear_between(self, keep=()):
        for m in list(self.mobjects):
            if m is self.dust or m in self.base or m in keep: continue
            self.remove(m)

    # ── 5  principle and close ────────────────────────────────────────────────────────────────────────────────────
    def s5(self):
        a, b = B[4], B[5]; D = b - a - 1.4; f = self.camera.frame
        em = chakra(1.35, "#2F6BFF", 3).shift(UP * 1.15); disc = Circle(radius=1.65, stroke_width=0, fill_color="#0b1c4d", fill_opacity=.9).move_to(em); gl = glow(4.5, GOLD, .4).move_to(em)
        ring = VGroup(*[person(k, skin=i % 4, height=1.25) for i, k in enumerate(["citizen", "woman", "official", "officer", "citizen", "woman", "official"])]).arrange(RIGHT, buff=.6).move_to(DOWN * 2.05)
        title = EN("ARTICLE 14", 76, GOLD, BOLD).move_to(UP * 3.1); line = EN("Equality Before Law  ·  Equal Protection of Laws", 36, INK, NORMAL).move_to(DOWN * .0 + UP * 0)
        line.move_to(DOWN * .75)
        self.flash(.4)
        em.set_z_index(2); disc.set_z_index(1); line.set_z_index(3)
        self.run([FadeIn(gl), FadeIn(disc, scale=.6), GrowFromCenter(em), FadeIn(title, shift=DOWN * .4)], D * .25)
        self.run([Rotate(em, angle=PI / 3, about_point=em.get_center(), rate_func=smooth), LaggedStart(*[FadeIn(p, shift=UP * .4) for p in ring], lag_ratio=.12)], D * .35)
        self.run([Write(line), f.animate.scale(.97)], D * .18)
        self.pad(b - .9)
        grp = VGroup(em, disc, gl, ring, title, line)
        self.play(f.animate.scale(.92), FadeOut(grp, scale=1.08), run_time=.9, rate_func=rush_into)
