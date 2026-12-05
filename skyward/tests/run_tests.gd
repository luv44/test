extends SceneTree
## Headless unit tests for the pure logic (SwingMath, CityLayout).
## Run:  godot --headless --path skyward --import      (first time only)
##       godot --headless --path skyward --script res://tests/run_tests.gd
## Exit code 0 = all pass. Mirrors tools/verify_logic.py (which was run in CI-less authoring).

var passed: int = 0
var failed: int = 0


func _initialize() -> void:
	for t: String in ["test_taut_pendulum", "test_attach_yank", "test_slack_free_fall", "test_pump_adds_energy", "test_city", "test_anchors", "test_routes"]:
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
	var sp: Vector3 = c.spawn_position() - Vector3(0, 8, 0)
	var aim: Vector3 = Vector3(1, 0.5, 0).normalized()
	var r: PackedVector3Array = c.rank_anchors(sp, aim)
	check(r.size() > 0, "spawn area has an anchor")
	for p in r:
		check(p.y >= sp.y + 5.0 and (p - sp).normalized().dot(aim) >= 0.45, "anchor above and ahead")
	return true


func test_routes() -> bool:
	var c: CityLayout = CityLayout.new()
	c.build()
	var start: int = c.nearest_building(c.spawn_position())
	for h in [Vector3(1, 0, 0), Vector3(0, 0, 1), Vector3(0, 0, -1)]:
		var route: PackedVector3Array = c.build_route(start, h, 8)
		check(route.size() >= 6, "route has >=6 gates (%d)" % route.size())
		for i in route.size() - 1:
			check(route[i].distance_to(route[i + 1]) <= 95.0, "gate gap <= 95 m")
	return true
