class_name Hud
extends CanvasLayer
## Stage 1 debug/feel HUD: speed, state, crosshair that shows tether availability, controls help.

var player: Player = null
var challenges: Challenges = null
var _info: Label
var _status: Label
var _help: Label
var _cross: ColorRect
var _fps_accum: float = 0.0
var _fps_text: String = ""
var _frames: int = 0

const STATE_NAMES: Array[String] = ["RUNNING", "AIRBORNE", "THREADLINE SWING", "WALL RUN", "CLIMBING"]


func _ready() -> void:
	layer = 10
	_info = Label.new()
	_info.position = Vector2(18.0, 14.0)
	_info.add_theme_font_size_override("font_size", 20)
	add_child(_info)
	_status = Label.new()
	_status.position = Vector2(18.0, 74.0)
	_status.add_theme_font_size_override("font_size", 22)
	_status.add_theme_color_override("font_color", Color(1.0, 0.8, 0.35))
	add_child(_status)
	_help = Label.new()
	_help.position = Vector2(18.0, 150.0)
	_help.add_theme_font_size_override("font_size", 16)
	_help.text = "CONTROLS\nWASD move   Mouse look   Space jump (hold for height)   Shift sprint / reel in rope\nHold RIGHT MOUSE (or E)  Threadline: green orb = anchor ready; release to let go\nSpace while swinging: release + boost   Hold W/A/S/D while swinging to pump\nWall run: sprint at a wall in the air while holding a direction; Space to wall-jump\nC (hold) near a wall: climb (W/S/A/D), Space to kick off, climb past the edge to mantle\nR respawn   Esc free mouse   H hide this help\nGamepad: L-stick move, R-stick look, A jump, RT Threadline, L3 sprint, X climb, Back respawn"
	add_child(_help)
	_cross = ColorRect.new()
	_cross.size = Vector2(10.0, 10.0)
	_cross.color = Color(1.0, 1.0, 1.0, 0.5)
	add_child(_cross)


func _process(delta: float) -> void:
	_fps_accum += delta
	_frames += 1
	if _fps_accum >= 0.5:
		_fps_text = "%d FPS" % int(round(_frames / _fps_accum))
		_fps_accum = 0.0
		_frames = 0
	if Input.is_action_just_pressed("help"):
		_help.visible = not _help.visible
	var vp: Vector2 = get_viewport().get_visible_rect().size
	_cross.position = vp * 0.5 - _cross.size * 0.5
	if player == null:
		return
	_cross.color = Color(0.4, 1.0, 0.6, 0.95) if player.preview_valid else Color(1.0, 1.0, 1.0, 0.4)
	var spd: float = player.velocity.length()
	_info.text = "%s\nSpeed %5.1f m/s  Height %5.1f m   %s" % [STATE_NAMES[player.state], spd, player.global_position.y, _fps_text]
	_status.text = challenges.status_text() if challenges != null else ""
