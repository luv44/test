class_name Challenges
extends Node3D
## Rooftop traversal gate challenges. Pass gate 0 to start the clock, then hit each gate in
## order. Gates are generated from the city layout (CityLayout.build_route), so they are
## always over real rooftops. Medal times are provisional and need tuning in-engine.

const GATE_RADIUS: float = 6.5
const COLORS: Array[Color] = [Color(1.0, 0.7, 0.2), Color(0.3, 0.9, 1.0), Color(0.9, 0.4, 1.0)]
const NAMES: Array[String] = ["Amber Run", "Glass Line", "Violet Sweep"]

var player: Player = null
var routes: Array[PackedVector3Array] = []
var _gate_nodes: Array[Array] = []        # per route: Array of MeshInstance3D
var _mats_dim: Array[StandardMaterial3D] = []
var _mats_next: Array[StandardMaterial3D] = []
var _active: int = -1                    # route currently running, -1 none
var _next_gate: int = 0
var _time: float = 0.0
var _message: String = ""
var _message_time: float = 0.0
var best_times: Array[float] = [0.0, 0.0, 0.0]


func setup(city: CityLayout, spawn: Vector3) -> void:
	var start: int = city.nearest_building(spawn)
	var headings: Array[Vector3] = [Vector3(1, 0, 0), Vector3(0, 0, 1), Vector3(0, 0, -1)]
	for r in headings.size():
		var route: PackedVector3Array = city.build_route(start, headings[r], 8)
		routes.append(route)
		var dim: StandardMaterial3D = _gate_material(COLORS[r], 0.5)
		var nxt: StandardMaterial3D = _gate_material(COLORS[r], 4.0)
		_mats_dim.append(dim)
		_mats_next.append(nxt)
		var nodes: Array = []
		for g in route.size():
			var m: MeshInstance3D = MeshInstance3D.new()
			var tm: TorusMesh = TorusMesh.new()
			tm.inner_radius = 5.0
			tm.outer_radius = 5.8
			tm.rings = 24
			tm.ring_segments = 10
			m.mesh = tm
			m.material_override = dim
			m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			var dir: Vector3 = Vector3(1, 0, 0)
			if g + 1 < route.size():
				dir = route[g + 1] - route[g]
			elif g > 0:
				dir = route[g] - route[g - 1]
			dir.y = 0.0
			dir = dir.normalized()
			# Torus axis is +Y; rotate it to +Z so the ring faces along the route.
			var facing: Basis = Basis.looking_at(dir, Vector3.UP)
			var ring_fix: Basis = Basis(Vector3.RIGHT, PI * 0.5)
			m.transform = Transform3D(facing * ring_fix, route[g])
			add_child(m)
			nodes.append(m)
		_gate_nodes.append(nodes)
	_refresh_materials()


func _gate_material(c: Color, energy: float) -> StandardMaterial3D:
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.albedo_color = c
	m.emission_enabled = true
	m.emission = c
	m.emission_energy_multiplier = energy
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	return m


func _route_par(r: int) -> float:
	var length: float = 0.0
	var route: PackedVector3Array = routes[r]
	for i in route.size() - 1:
		length += route[i].distance_to(route[i + 1])
	return length / 22.0 + 3.0


func _refresh_materials() -> void:
	for r in routes.size():
		var nodes: Array = _gate_nodes[r]
		for g in nodes.size():
			var m: MeshInstance3D = nodes[g]
			var is_next: bool = false
			if _active == r:
				is_next = g == _next_gate
			else:
				is_next = g == 0
			m.material_override = _mats_next[r] if is_next else _mats_dim[r]
			m.visible = _active == -1 or _active == r


func _physics_process(delta: float) -> void:
	if player == null:
		return
	if _message_time > 0.0:
		_message_time -= delta
		if _message_time <= 0.0:
			_message = ""
	var ppos: Vector3 = player.global_position + Vector3.UP * 1.0
	if _active == -1:
		for r in routes.size():
			if ppos.distance_to(routes[r][0]) < GATE_RADIUS:
				_active = r
				_next_gate = 1
				_time = 0.0
				_refresh_materials()
				break
		return
	_time += delta
	var route: PackedVector3Array = routes[_active]
	if ppos.distance_to(route[_next_gate]) < GATE_RADIUS:
		_next_gate += 1
		if _next_gate >= route.size():
			_finish()
		else:
			_refresh_materials()
	elif _time > _route_par(_active) * 2.2:
		_message = "%s: time ran out. Fly through the first gate to retry." % NAMES[_active]
		_message_time = 4.0
		_reset()


func _finish() -> void:
	var r: int = _active
	var par: float = _route_par(r)
	var medal: String = "Finished"
	if _time <= par:
		medal = "GOLD"
	elif _time <= par * 1.3:
		medal = "SILVER"
	elif _time <= par * 1.7:
		medal = "BRONZE"
	var best_note: String = ""
	if best_times[r] <= 0.0 or _time < best_times[r]:
		best_times[r] = _time
		best_note = "  (new best)"
	_message = "%s complete: %.1fs  %s  (par %.1fs)%s" % [NAMES[r], _time, medal, par, best_note]
	_message_time = 8.0
	_reset()


func _reset() -> void:
	_active = -1
	_next_gate = 0
	_time = 0.0
	_refresh_materials()


func status_text() -> String:
	if _active >= 0:
		return "%s  gate %d/%d   %.1fs   (par %.0fs)" % [NAMES[_active], _next_gate, routes[_active].size() - 1, _time, _route_par(_active)]
	if _message != "":
		return _message
	return "Rooftop gates glow near the spawn roof: fly through the bright ring to start a run."
