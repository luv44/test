class_name Player
extends CharacterBody3D
## Skein, the hero. Third-person traversal controller.
## States: GROUND, AIR, SWING (Threadline), WALL_RUN, CLIMB.
## Everything is built in code (no hand-serialised scene). The body mesh is PLACEHOLDER art.

signal state_changed(new_state: int)
signal tether_attached(point: Vector3)
signal tether_released()

enum State { GROUND, AIR, SWING, WALL_RUN, CLIMB }

# --- tuning (units: metres, seconds) ---
@export_group("Ground")
@export var run_speed: float = 12.0
@export var sprint_speed: float = 20.0
@export var ground_accel: float = 70.0
@export var ground_decel: float = 50.0
@export var overspeed_decel: float = 14.0   # bleed momentum slowly after landing from a swing
@export_group("Air")
@export var jump_velocity: float = 10.0
@export var gravity: float = 24.0
@export var fall_gravity_mult: float = 1.2
@export var terminal_velocity: float = 70.0
@export var air_speed: float = 14.0
@export var air_accel: float = 26.0
@export var coyote_time: float = 0.12
@export var jump_buffer_time: float = 0.12
@export_group("Threadline")
@export var tether_range: float = 95.0
@export var swing_pump_accel: float = 12.0
@export var reel_speed: float = 14.0
@export var release_jump_boost: float = 6.0
@export var attach_cooldown: float = 0.10
@export_group("Wall")
@export var wall_run_min_speed: float = 7.0
@export var wall_run_speed: float = 15.0
@export var wall_run_gravity_mult: float = 0.10
@export var wall_run_max_time: float = 1.8
@export var wall_jump_out: float = 9.0
@export var wall_jump_up: float = 11.0
@export var climb_speed: float = 5.0

# --- references set by the world ---
var city: CityLayout = null
var cam: Camera3D = null

# --- state ---
var state: int = State.AIR
var anchor: Vector3 = Vector3.ZERO
var rope_len: float = 0.0
var preview_valid: bool = false
var preview_point: Vector3 = Vector3.ZERO
var last_safe_position: Vector3 = Vector3.ZERO

var _coyote: float = 0.0
var _jump_buffer: float = 0.0
var _jumped: bool = false
var _cut_armed: bool = false   # variable-jump cut only applies to real jumps
var _attach_cd: float = 0.0
var _wall_normal: Vector3 = Vector3.ZERO
var _wall_run_time: float = 0.0
var _wall_run_left: float = 0.0
var _wall_cooldown: float = 0.0
var _no_wall_time: float = 0.0
var _safe_timer: float = 0.0
var _preview_tick: int = 0
var _preview_dirty: bool = true

var _visual: Node3D
var _tether_mesh: MeshInstance3D
var _marker: MeshInstance3D


func _ready() -> void:
	collision_layer = 2
	collision_mask = 1
	floor_snap_length = 0.5
	floor_max_angle = deg_to_rad(50.0)
	max_slides = 6
	var col: CollisionShape3D = CollisionShape3D.new()
	var cap: CapsuleShape3D = CapsuleShape3D.new()
	cap.radius = 0.4
	cap.height = 1.8
	col.shape = cap
	col.position = Vector3(0.0, 0.9, 0.0)
	add_child(col)
	_build_placeholder_body()
	_build_tether_visuals()
	_wall_run_left = wall_run_max_time
	last_safe_position = global_position


func _build_placeholder_body() -> void:
	# PLACEHOLDER hero: capsule torso, sphere head, emissive amber visor and chest thread-mark.
	_visual = Node3D.new()
	add_child(_visual)
	var suit: StandardMaterial3D = StandardMaterial3D.new()
	suit.albedo_color = Color(0.09, 0.12, 0.22)
	suit.roughness = 0.5
	var amber: StandardMaterial3D = StandardMaterial3D.new()
	amber.albedo_color = Color(1.0, 0.62, 0.15)
	amber.emission_enabled = true
	amber.emission = Color(1.0, 0.55, 0.1)
	amber.emission_energy_multiplier = 1.6
	var body: MeshInstance3D = MeshInstance3D.new()
	var cm: CapsuleMesh = CapsuleMesh.new()
	cm.radius = 0.38
	cm.height = 1.5
	body.mesh = cm
	body.material_override = suit
	body.position = Vector3(0.0, 0.85, 0.0)
	_visual.add_child(body)
	var head: MeshInstance3D = MeshInstance3D.new()
	var sm: SphereMesh = SphereMesh.new()
	sm.radius = 0.24
	sm.height = 0.48
	head.mesh = sm
	head.material_override = suit
	head.position = Vector3(0.0, 1.72, 0.0)
	_visual.add_child(head)
	var visor: MeshInstance3D = MeshInstance3D.new()
	var vm: BoxMesh = BoxMesh.new()
	vm.size = Vector3(0.34, 0.08, 0.12)
	visor.mesh = vm
	visor.material_override = amber
	visor.position = Vector3(0.0, 1.74, -0.2)
	_visual.add_child(visor)
	var mark: MeshInstance3D = MeshInstance3D.new()
	var mm: BoxMesh = BoxMesh.new()
	mm.size = Vector3(0.2, 0.2, 0.05)
	mark.mesh = mm
	mark.material_override = amber
	mark.position = Vector3(0.0, 1.1, -0.36)
	mark.rotation_degrees = Vector3(0.0, 0.0, 45.0)
	_visual.add_child(mark)


func _build_tether_visuals() -> void:
	var line_mat: StandardMaterial3D = StandardMaterial3D.new()
	line_mat.albedo_color = Color(0.95, 0.95, 1.0)
	line_mat.emission_enabled = true
	line_mat.emission = Color(0.7, 0.85, 1.0)
	line_mat.emission_energy_multiplier = 1.2
	_tether_mesh = MeshInstance3D.new()
	var cyl: CylinderMesh = CylinderMesh.new()
	cyl.top_radius = 0.03
	cyl.bottom_radius = 0.03
	cyl.height = 1.0
	cyl.radial_segments = 6
	cyl.rings = 1
	_tether_mesh.mesh = cyl
	_tether_mesh.material_override = line_mat
	_tether_mesh.top_level = true
	_tether_mesh.visible = false
	_tether_mesh.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(_tether_mesh)

	var marker_mat: StandardMaterial3D = StandardMaterial3D.new()
	marker_mat.albedo_color = Color(0.4, 1.0, 0.7)
	marker_mat.emission_enabled = true
	marker_mat.emission = Color(0.3, 1.0, 0.6)
	marker_mat.emission_energy_multiplier = 2.5
	marker_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_marker = MeshInstance3D.new()
	var s: SphereMesh = SphereMesh.new()
	s.radius = 0.45
	s.height = 0.9
	s.radial_segments = 12
	s.rings = 6
	_marker.mesh = s
	_marker.material_override = marker_mat
	_marker.top_level = true
	_marker.visible = false
	_marker.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(_marker)


# ---------------------------------------------------------------- input helpers

func _wish_dir() -> Vector3:
	var iv: Vector2 = Input.get_vector("move_left", "move_right", "move_forward", "move_back")
	if cam == null:
		return Vector3(iv.x, 0.0, iv.y).limit_length(1.0)
	var b: Basis = cam.global_transform.basis
	var fwd: Vector3 = Vector3(-b.z.x, 0.0, -b.z.z).normalized()
	var right: Vector3 = Vector3(b.x.x, 0.0, b.x.z).normalized()
	return (right * iv.x + fwd * (-iv.y)).limit_length(1.0)


func _hand_position() -> Vector3:
	return global_position + Vector3(0.0, 1.3, 0.0)


# ---------------------------------------------------------------- main loop

func _physics_process(delta: float) -> void:
	_tick_timers(delta)
	if Input.is_action_just_pressed("respawn") or global_position.y < -40.0:
		respawn()
	_update_preview()
	_handle_tether_input()
	match state:
		State.GROUND:
			_state_ground(delta)
		State.AIR:
			_state_air(delta)
		State.SWING:
			_state_swing(delta)
		State.WALL_RUN:
			_state_wall_run(delta)
		State.CLIMB:
			_state_climb(delta)
	_update_visuals(delta)
	_record_safe_position(delta)


func _tick_timers(delta: float) -> void:
	_coyote = maxf(_coyote - delta, 0.0)
	_jump_buffer = maxf(_jump_buffer - delta, 0.0)
	_attach_cd = maxf(_attach_cd - delta, 0.0)
	_wall_cooldown = maxf(_wall_cooldown - delta, 0.0)
	if Input.is_action_just_pressed("jump"):
		_jump_buffer = jump_buffer_time


func _enter(new_state: int) -> void:
	if new_state == state:
		return
	var old: int = state
	state = new_state
	if new_state == State.GROUND:
		_jumped = false
		_cut_armed = false
		_wall_run_left = wall_run_max_time
		_wall_run_time = 0.0
	elif new_state == State.WALL_RUN:
		_wall_run_time = 0.0
		velocity.y = maxf(velocity.y, 3.0)
	elif new_state == State.CLIMB:
		_no_wall_time = 0.0
		velocity = Vector3.ZERO
	if old == State.SWING:
		_tether_mesh.visible = false
		tether_released.emit()
	state_changed.emit(new_state)


func respawn() -> void:
	if state == State.SWING:
		_enter(State.AIR)
	global_position = last_safe_position + Vector3.UP * 1.0
	velocity = Vector3.ZERO
	_enter(State.AIR)


func _record_safe_position(delta: float) -> void:
	_safe_timer += delta
	if _safe_timer >= 0.5 and state == State.GROUND and is_on_floor():
		_safe_timer = 0.0
		last_safe_position = global_position


# ---------------------------------------------------------------- tether

func _update_preview() -> void:
	if city == null or cam == null:
		preview_valid = false
		_marker.visible = false
		return
	# The anchor search is brute force over the city: refresh at 30 Hz (every 4th tick at 120 Hz).
	_preview_tick += 1
	if _preview_tick % 4 != 0 and not _preview_dirty:
		_refresh_marker()
		return
	_preview_dirty = false
	preview_valid = false
	var aim: Vector3 = -cam.global_transform.basis.z
	aim = Vector3(aim.x, maxf(aim.y, 0.35), aim.z).normalized()
	var origin: Vector3 = global_position + Vector3.UP * 1.0
	var cands: PackedVector3Array = city.rank_anchors(origin, aim, tether_range, 5.0, 0.45, 4)
	var space: PhysicsDirectSpaceState3D = get_world_3d().direct_space_state
	for p in cands:
		var target: Vector3 = p + Vector3.UP * 0.4
		var q: PhysicsRayQueryParameters3D = PhysicsRayQueryParameters3D.create(origin, target, 1, [get_rid()])
		var hit: Dictionary = space.intersect_ray(q)
		var clear: bool = hit.is_empty()
		if not clear:
			var hp: Vector3 = hit["position"]
			clear = hp.distance_to(target) < 1.5
		if clear:
			preview_point = p
			preview_valid = true
			break
	_refresh_marker()


## Orb at the pivot: shows the ready anchor, and stays on it while swinging.
func _refresh_marker() -> void:
	if state == State.SWING:
		_marker.visible = true
		_marker.global_position = anchor
	else:
		_marker.visible = preview_valid
		if preview_valid:
			_marker.global_position = preview_point


func _handle_tether_input() -> void:
	var held: bool = Input.is_action_pressed("tether")
	if state == State.SWING:
		if not held:
			_release_tether(false)
		return
	if held and _attach_cd <= 0.0 and preview_valid:
		_attach(preview_point)


func _attach(point: Vector3) -> void:
	_preview_dirty = true
	anchor = point
	rope_len = SwingMath.rope_length_for(_hand_position().distance_to(point))
	if is_on_floor():
		velocity.y = maxf(velocity.y, 5.0)   # small hop so we leave the roof
	_tether_mesh.visible = true
	_enter(State.SWING)
	tether_attached.emit(point)


func _release_tether(with_jump: bool) -> void:
	velocity = SwingMath.release_velocity(velocity)
	if with_jump:
		velocity.y += release_jump_boost
	_attach_cd = attach_cooldown
	_jumped = true
	_enter(State.AIR)


func _update_tether_line() -> void:
	var a: Vector3 = _hand_position()
	var d: Vector3 = anchor - a
	var l: float = d.length()
	if l < 0.05:
		return
	var dir: Vector3 = d / l
	var q: Quaternion = Quaternion.IDENTITY
	if absf(dir.y) < 0.9999:
		q = Quaternion(Vector3.UP, dir)
	elif dir.y < 0.0:
		q = Quaternion(Vector3.RIGHT, PI)
	var bs: Basis = Basis(q).scaled(Vector3(1.0, l, 1.0))
	_tether_mesh.global_transform = Transform3D(bs, a + d * 0.5)


# ---------------------------------------------------------------- states

func _apply_air_gravity(delta: float, mult: float = 1.0) -> void:
	var g: float = gravity * mult
	if velocity.y < 0.0:
		g *= fall_gravity_mult
	velocity.y = maxf(velocity.y - g * delta, -terminal_velocity)


func _do_jump() -> void:
	velocity.y = jump_velocity
	_jump_buffer = 0.0
	_coyote = 0.0
	_jumped = true
	_cut_armed = true
	if state != State.AIR:
		_enter(State.AIR)


func _state_ground(delta: float) -> void:
	var wish: Vector3 = _wish_dir()
	var target_speed: float = sprint_speed if Input.is_action_pressed("sprint") else run_speed
	var hv: Vector3 = Vector3(velocity.x, 0.0, velocity.z)
	var rate: float = ground_accel
	if wish.length() < 0.05:
		rate = ground_decel
	elif hv.length() > target_speed:
		rate = overspeed_decel
	hv = hv.move_toward(wish * target_speed, rate * delta)
	velocity.x = hv.x
	velocity.z = hv.z
	velocity.y = -2.0
	if _jump_buffer > 0.0:
		_do_jump()
		_state_air_move(delta)
		return
	move_and_slide()
	if not is_on_floor():
		_coyote = coyote_time
		_enter(State.AIR)
	elif Input.is_action_pressed("climb") and is_on_wall():
		var wn: Vector3 = get_wall_normal()
		if absf(wn.y) < 0.2:
			_wall_normal = wn
			_enter(State.CLIMB)


func _state_air(delta: float) -> void:
	if _jump_buffer > 0.0 and _coyote > 0.0 and not _jumped:
		_do_jump()
	# variable jump height: releasing jump early cuts the rise
	if _cut_armed and velocity.y > 3.0 and not Input.is_action_pressed("jump"):
		velocity.y *= 0.55
		_cut_armed = false
	_state_air_move(delta)


func _state_air_move(delta: float) -> void:
	var wish: Vector3 = _wish_dir()
	var hv: Vector3 = Vector3(velocity.x, 0.0, velocity.z)
	var cap: float = maxf(hv.length(), air_speed)   # steering never adds speed beyond prior or air_speed
	hv += wish * air_accel * delta
	hv = hv.limit_length(cap)
	velocity.x = hv.x
	velocity.z = hv.z
	_apply_air_gravity(delta)
	move_and_slide()
	if is_on_floor():
		_enter(State.GROUND)
		return
	if is_on_wall_only():
		_try_wall_states()


func _try_wall_states() -> void:
	var n: Vector3 = get_wall_normal()
	if absf(n.y) > 0.2:
		return
	if Input.is_action_pressed("climb"):
		_wall_normal = n
		_enter(State.CLIMB)
		return
	var hv: Vector3 = Vector3(velocity.x, 0.0, velocity.z)
	# shallow approach only: a head-on hit must not fling the player sideways along the wall
	var shallow: bool = hv.length() > 0.01 and absf(hv.normalized().dot(n)) < 0.75
	if shallow and _wall_cooldown <= 0.0 and _wall_run_left > 0.0 and hv.length() >= wall_run_min_speed and _wish_dir().length() > 0.2:
		_wall_normal = n
		_enter(State.WALL_RUN)


func _state_swing(delta: float) -> void:
	var hand: Vector3 = _hand_position()
	velocity.y -= SwingMath.GRAVITY * delta
	velocity = SwingMath.constrain_velocity(hand, velocity, anchor, rope_len)
	var iv: Vector2 = Input.get_vector("move_left", "move_right", "move_forward", "move_back")
	velocity = SwingMath.pump_velocity(hand, velocity, anchor, clampf(iv.length(), 0.0, 1.0), swing_pump_accel, delta)
	if Input.is_action_pressed("sprint"):
		rope_len = maxf(SwingMath.MIN_ROPE, minf(rope_len, hand.distance_to(anchor)) - reel_speed * delta)
	velocity = SwingMath.clamp_speed(velocity)
	if _jump_buffer > 0.0:
		_jump_buffer = 0.0
		_release_tether(true)
		move_and_slide()
		return
	move_and_slide()
	if is_on_floor() and velocity.y <= 0.0:
		_release_tether(false)
		_enter(State.GROUND)
		return


func _state_wall_run(delta: float) -> void:
	if not is_on_wall():
		_wall_cooldown = 0.15
		_enter(State.AIR)
		return
	_wall_normal = get_wall_normal()
	var n: Vector3 = _wall_normal
	var t: Vector3 = n.cross(Vector3.UP).normalized()
	var hv: Vector3 = Vector3(velocity.x, 0.0, velocity.z)
	if hv.dot(t) < 0.0:
		t = -t
	var spd: float = maxf(hv.length(), wall_run_speed)
	spd = minf(spd, sprint_speed + 6.0)
	_wall_run_time += delta
	_wall_run_left = maxf(wall_run_max_time - _wall_run_time, 0.0)
	var wish: Vector3 = _wish_dir()
	if _jump_buffer > 0.0:
		_jump_buffer = 0.0
		velocity = n * wall_jump_out + t * spd * 0.9 + Vector3.UP * wall_jump_up
		_wall_cooldown = 0.25
		_jumped = true
		_enter(State.AIR)
		move_and_slide()
		return
	if _wall_run_left <= 0.0 or wish.length() < 0.2 or wish.dot(n) > 0.6 or hv.length() < 4.0:
		_wall_cooldown = 0.4
		_enter(State.AIR)
		return
	velocity.x = t.x * spd - n.x * 3.0
	velocity.z = t.z * spd - n.z * 3.0
	velocity.y -= gravity * wall_run_gravity_mult * delta
	move_and_slide()
	if is_on_floor():
		_enter(State.GROUND)


func _state_climb(delta: float) -> void:
	if not Input.is_action_pressed("climb"):
		_enter(State.AIR)
		return
	if is_on_wall():
		_wall_normal = get_wall_normal()
		_no_wall_time = 0.0
	else:
		_no_wall_time += delta
	var n: Vector3 = _wall_normal
	var iv: Vector2 = Input.get_vector("move_left", "move_right", "move_forward", "move_back")
	var right: Vector3 = Vector3.UP.cross(n).normalized()
	if _jump_buffer > 0.0:
		_jump_buffer = 0.0
		velocity = n * 8.0 + Vector3.UP * 10.0
		_wall_cooldown = 0.3
		_jumped = true
		_enter(State.AIR)
		move_and_slide()
		return
	if _no_wall_time > 0.06:
		# ran out of wall: mantle over the roof edge when climbing up, otherwise let go
		if iv.y < -0.1:
			velocity = -n * 5.0 + Vector3.UP * 8.0
			_wall_cooldown = 0.3
		_enter(State.AIR)
		return
	velocity = right * (iv.x * climb_speed * 0.8) + Vector3.UP * (-iv.y * climb_speed) - n * 2.0
	move_and_slide()
	if is_on_floor() and iv.y > 0.1:
		_enter(State.GROUND)


# ---------------------------------------------------------------- visuals

func _update_visuals(delta: float) -> void:
	var hv: Vector3 = Vector3(velocity.x, 0.0, velocity.z)
	var target_yaw: float = _visual.rotation.y
	if state == State.WALL_RUN or state == State.CLIMB:
		target_yaw = atan2(_wall_normal.x, _wall_normal.z)   # face the wall (forward is -normal)
		if state == State.WALL_RUN:
			var t: Vector3 = _wall_normal.cross(Vector3.UP)
			if hv.dot(t) < 0.0:
				t = -t
			target_yaw = atan2(-t.x, -t.z)
	elif hv.length() > 1.0:
		target_yaw = atan2(-hv.x, -hv.z)
	_visual.rotation.y = lerp_angle(_visual.rotation.y, target_yaw, 1.0 - exp(-14.0 * delta))
	var lean: float = 0.0
	if state == State.SWING:
		lean = -0.5
	elif state == State.AIR:
		lean = -0.2
	_visual.rotation.x = lerpf(_visual.rotation.x, lean, 1.0 - exp(-8.0 * delta))
	if state == State.SWING:
		_update_tether_line()
