extends SceneTree
## Headless unit tests for the pure logic (SwingMath, CityLayout).
## Run:  godot --headless --path skyward --import      (first time only)
##       godot --headless --path skyward --script res://tests/run_tests.gd
## Exit code 0 = all pass. Mirrors tools/verify_logic.py (which was run in CI-less authoring).

var passed: int = 0
var failed: int = 0


func _initialize() -> void:
	for t: String in ["test_taut_pendulum", "test_attach_yank", "test_slack_free_fall", "test_pump_adds_energy", "test_city", "test_anchors", "test_routes", "test_swing_collision"]:
		if call(t) != true:
			failed += 1
			push_error("FAIL %s: did not finish (runtime error?)" % t)
	print("Results: %d passed, %d failed" % [passed, failed])
	quit(1 if failed > 0 else 0)


func check(ok: bool, label: String) -> void:
	if ok:
		passed += 1
	else:
		failed += 1
		push_error("FAIL " + label)


func _energy(p: Vector3, v: Vector3) -> float:
	return 0.5 * v.dot(v) + SwingMath.GRAVITY * p.y


func _pendulum(dt: float, rope_frac: float, pump: float) -> Array[float]:
	var anchor: Vector3 = Vector3(0.0, 70.0, 0.0)
	var pos: Vector3 = Vector3(-28.0, 38.0, 0.0)
	var vel: Vector3 = Vector3.ZERO
	var rope: float = pos.distance_to(anchor) * rope_frac
	var e0: float = _energy(pos, vel)
	var emax: float = e0
	var vmax: float = 0.0
	var smax: float = 0.0
	for n in int(12.0 / dt):
		var r: Array[Vector3] = SwingMath.step(pos, vel, anchor, rope, dt, pump, 14.0)
		pos = r[0]
		vel = r[1]
		emax = maxf(emax, _energy(pos, vel))
		vmax = maxf(vmax, vel.length())
		smax = maxf(smax, pos.distance_to(anchor) - rope)
	var out: Array[float] = [e0, emax, vmax, smax, rope]
	return out


func test_taut_pendulum() -> bool:
	for dt in [1.0 / 60.0, 1.0 / 120.0, 1.0 / 144.0]:
		var r: Array[float] = _pendulum(dt, 1.0, 0.0)
		var gain: float = (r[1] - r[0]) / (SwingMath.GRAVITY * r[4])
		check(gain < 0.01, "taut pendulum energy gain %f at dt=%f" % [gain, dt])
		check(r[3] < 0.2, "taut pendulum stretch %f at dt=%f" % [r[3], dt])
	return true


func test_attach_yank() -> bool:
	for dt in [1.0 / 60.0, 1.0 / 120.0]:
		var r: Array[float] = _pendulum(dt, SwingMath.ROPE_FRACTION, 0.0)
		var gain: float = (r[1] - r[0]) / (SwingMath.GRAVITY * r[4])
		check(gain < 0.35 and r[2] < 35.0, "attach yank gain %f vmax %f at dt=%f" % [gain, r[2], dt])
	return true


func test_slack_free_fall() -> bool:
	var r: Array[Vector3] = SwingMath.step(Vector3(0, 10, 0), Vector3.ZERO, Vector3(0, 100, 0), 200.0, 1.0 / 120.0)
	check(absf(r[1].y + SwingMath.GRAVITY / 120.0) < 0.000001, "slack rope is free fall")
	return true


func test_pump_adds_energy() -> bool:
	var a: Array[float] = _pendulum(1.0 / 120.0, 1.0, 1.0)
	var b: Array[float] = _pendulum(1.0 / 120.0, 1.0, 0.0)
	check(a[1] > b[1] + 50.0, "pump adds energy")
	check(a[2] <= SwingMath.MAX_SPEED + 0.001, "speed cap")
	return true


func test_city() -> bool:
	var c: CityLayout = CityLayout.new()
	c.build()
	var d: CityLayout = CityLayout.new()
	d.build()
	check(c.count() > 100 and c.count() < 400, "building count %d" % c.count())
	check(c.count() == d.count() and c.sizes == d.sizes, "layout is deterministic")
	var overlaps: int = 0
	for i in c.count():
		for j in range(i + 1, c.count()):
			if absf(c.centers[i].x - c.centers[j].x) < (c.sizes[i].x + c.sizes[j].x) * 0.5 and absf(c.centers[i].z - c.centers[j].z) < (c.sizes[i].z + c.sizes[j].z) * 0.5:
				overlaps += 1
	check(overlaps == 0, "no footprint overlaps (%d)" % overlaps)
	var sp: Vector3 = c.spawn_position()
	check(sp.y > 40.0, "spawn is on a roof (y=%f)" % sp.y)
	return true


func test_anchors() -> bool:
	var c: CityLayout = CityLayout.new()
	c.build()
	var sp: Vector3 = c.spawn_position()
	var covered: int = 0
	for h: Vector3 in [Vector3(1, 0, 0), Vector3(-1, 0, 0), Vector3(0, 0, 1), Vector3(0, 0, -1)]:
		var o: Vector3 = Vector3(sp.x + h.x * 18.0, sp.y - 3.0, sp.z + h.z * 18.0)
		var aim: Vector3 = Vector3(h.x, 0.5, h.z).normalized()
		var r: PackedVector3Array = c.rank_anchors(o, aim)
		if not r.is_empty():
			covered += 1
		for p in r:
			check(p.y >= o.y + 5.0 and (p - o).normalized().dot(aim) >= CityLayout.WIDE_CONE - 0.0001, "anchor above and ahead")
			check(c.segment_clear(o, p, CityLayout.LOS_MARGIN, CityLayout.LOS_SLACK), "anchor has line of sight")
			check(not c.point_in_building(p, 0.5), "pivot hangs in open air")
	check(covered >= 2, "spawn roof has anchors in >= 2 headings (%d)" % covered)
	# a point inside a building must not get a tether through it
	check(c.point_in_building(Vector3(c.centers[0].x, 3.0, c.centers[0].z), 0.0), "point_in_building sanity")
	return true


func test_routes() -> bool:
	var c: CityLayout = CityLayout.new()
	c.build()
	var sp: Vector3 = c.spawn_position()
	var start: int = c.nearest_building(sp)
	var firsts: Array[Vector3] = []
	for h in [Vector3(1, 0, 0), Vector3(0, 0, 1), Vector3(0, 0, -1)]:
		var route: PackedVector3Array = c.build_route(start, h, 8)
		check(route.size() >= 6, "route has >=6 gates (%d)" % route.size())
		for i in route.size() - 1:
			check(route[i].distance_to(route[i + 1]) <= 110.0, "gate gap <= 110 m")
		for g in route:
			check(not c.point_in_building(g, 2.0), "gate not inside a building")
		firsts.append(route[0])
		check(route[0].distance_to(sp + Vector3.UP) > Challenges.GATE_RADIUS + 4.0, "gate 0 not at the spawn")
	for i in firsts.size():
		for j in range(i + 1, firsts.size()):
			check(firsts[i].distance_to(firsts[j]) > 2.0 * Challenges.GATE_RADIUS, "each route's start gate is separately reachable")
	return true


func test_swing_collision() -> bool:
	var c: CityLayout = CityLayout.new()
	c.build()
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = 5
	var n: int = 0
	var before_bottom: int = 0
	var any_hit: int = 0
	var guard: int = 0
	while n < 150 and guard < 20000:
		guard += 1
		var pt: Vector3 = Vector3(rng.randf_range(-300.0, 300.0), rng.randf_range(15.0, 70.0), rng.randf_range(-300.0, 300.0))
		if c.point_in_building(pt, 1.0) or c.point_in_building(pt - Vector3(0, 1.3, 0), 1.0):
			continue
		var ang: float = rng.randf_range(0.0, TAU)
		var aim: Vector3 = Vector3(cos(ang), 0.5, sin(ang)).normalized()
		var r: PackedVector3Array = c.rank_anchors(pt, aim)
		if r.is_empty():
			continue
		var pv: Vector3 = r[0]
		var hd: Vector3 = Vector3(pv.x - pt.x, 0.0, pv.z - pt.z).normalized()
		var sp: float = rng.randf_range(6.0, 14.0)
		var pos: Vector3 = pt
		var vel: Vector3 = hd * sp
		var rope: float = SwingMath.rope_length_for(pos.distance_to(pv))
		var dt: float = 1.0 / 120.0
		n += 1
		var hit_t: float = -1.0
		var bottom_t: float = -1.0
		for k in int(3.0 / dt):
			var st: Array[Vector3] = SwingMath.step(pos, vel, pv, rope, dt)
			pos = st[0]
			vel = st[1]
			var t: float = float(k + 1) * dt
			if bottom_t < 0.0 and pos.y < pv.y - rope + 0.5:
				bottom_t = t
			if pos.y - 1.3 < 0.0 or c.point_in_building(pos, 0.4) or c.point_in_building(pos - Vector3(0, 1.3, 0), 0.4):
				hit_t = t
				break
		if hit_t >= 0.0:
			any_hit += 1
			if bottom_t < 0.0 or hit_t < bottom_t:
				before_bottom += 1
	check(n >= 100, "enough swing samples (%d)" % n)
	check(float(before_bottom) / float(maxi(n, 1)) <= 0.08, "swings hitting geometry before arc bottom: %d/%d" % [before_bottom, n])
	check(float(any_hit) / float(maxi(n, 1)) <= 0.18, "swings hitting geometry within 3 s: %d/%d" % [any_hit, n])
	return true
