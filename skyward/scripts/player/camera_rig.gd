class_name CameraRig
extends Node3D
## Third-person camera for fast movement.
## - Exponential (frame-rate independent) smoothing of the focus point.
## - Velocity look-ahead, speed-driven FOV and distance.
## - Ray-based collision (pulls in instantly, eases back out).
## - Gentle auto-recentre behind travel direction when the player is not looking around.
## Runs at process_priority 100 so it updates after the player moved this physics tick.

@export var mouse_sens: float = 0.0024
@export var pad_sens: float = 2.6
@export var base_distance: float = 7.5
@export var fast_distance: float = 11.0
@export var base_fov: float = 72.0
@export var fast_fov: float = 96.0
@export var focus_rate: float = 14.0
@export var lead_time: float = 0.07
@export var recentre_delay: float = 1.2
@export var recentre_rate: float = 1.6

var target: Player = null
var camera: Camera3D
var yaw: float = 0.0
var pitch: float = -0.25
var _focus: Vector3 = Vector3.ZERO
var _dist: float = 7.5
var _fov: float = 72.0
var _idle: float = 99.0


func _ready() -> void:
	process_priority = 100
	camera = Camera3D.new()
	camera.fov = base_fov
	camera.near = 0.15
	camera.far = 1600.0
	add_child(camera)
	camera.make_current()


func snap_to_target() -> void:
	if target == null:
		return
	_focus = target.global_position + Vector3.UP * 1.4
	global_position = _focus


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		var mm: InputEventMouseMotion = event as InputEventMouseMotion
		yaw -= mm.relative.x * mouse_sens
		pitch = clampf(pitch - mm.relative.y * mouse_sens, -1.25, 1.1)
		_idle = 0.0


func _physics_process(delta: float) -> void:
	if target == null:
		return
	var vel: Vector3 = target.velocity
	var speed: float = vel.length()
	var speed_t: float = clampf((speed - 12.0) / 40.0, 0.0, 1.0)

	var look: Vector2 = Input.get_vector("look_left", "look_right", "look_up", "look_down")
	if look.length() > 0.05:
		yaw -= look.x * pad_sens * delta
		pitch = clampf(pitch - look.y * pad_sens * delta, -1.25, 1.1)
		_idle = 0.0
	_idle += delta

	# Auto recentre behind travel direction when idle and moving fast horizontally.
	var hv: Vector3 = Vector3(vel.x, 0.0, vel.z)
	if _idle > recentre_delay and hv.length() > 9.0:
		var want: float = atan2(-hv.x, -hv.z)
		yaw = lerp_angle(yaw, want, 1.0 - exp(-recentre_rate * delta))

	var lead: Vector3 = (vel * lead_time).limit_length(6.0)
	var goal: Vector3 = target.global_position + Vector3.UP * 1.4 + lead
	_focus = _focus.lerp(goal, 1.0 - exp(-focus_rate * delta))
	global_position = _focus
	rotation = Vector3(pitch, yaw, 0.0)

	# Distance with collision.
	var want_dist: float = lerpf(base_distance, fast_distance, speed_t)
	var back: Vector3 = global_transform.basis.z
	var space: PhysicsDirectSpaceState3D = get_world_3d().direct_space_state
	var q: PhysicsRayQueryParameters3D = PhysicsRayQueryParameters3D.create(_focus, _focus + back * (want_dist + 0.4), 1)
	var hit: Dictionary = space.intersect_ray(q)
	if not hit.is_empty():
		var hp: Vector3 = hit["position"]
		want_dist = maxf(0.9, _focus.distance_to(hp) - 0.4)
	if want_dist < _dist:
		_dist = want_dist                                   # never let a wall sit in front of the lens
	else:
		_dist = lerpf(_dist, want_dist, 1.0 - exp(-4.0 * delta))
	camera.position = Vector3(0.0, 0.35, _dist)

	var want_fov: float = lerpf(base_fov, fast_fov, speed_t)
	_fov = lerpf(_fov, want_fov, 1.0 - exp(-5.0 * delta))
	camera.fov = _fov
