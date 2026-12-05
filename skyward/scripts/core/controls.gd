extends Node
## Autoload "Controls". Registers every input action in code (keyboard + mouse + gamepad)
## so project.godot needs no hand-serialised [input] block. Stage 7 rebinding builds on
## this: it can read/replace events with InputMap and persist them.

func _init() -> void:
	_key(&"move_forward", KEY_W)
	_key(&"move_back", KEY_S)
	_key(&"move_left", KEY_A)
	_key(&"move_right", KEY_D)
	_pad_axis(&"move_forward", JOY_AXIS_LEFT_Y, -1.0)
	_pad_axis(&"move_back", JOY_AXIS_LEFT_Y, 1.0)
	_pad_axis(&"move_left", JOY_AXIS_LEFT_X, -1.0)
	_pad_axis(&"move_right", JOY_AXIS_LEFT_X, 1.0)

	_pad_axis(&"look_up", JOY_AXIS_RIGHT_Y, -1.0)
	_pad_axis(&"look_down", JOY_AXIS_RIGHT_Y, 1.0)
	_pad_axis(&"look_left", JOY_AXIS_RIGHT_X, -1.0)
	_pad_axis(&"look_right", JOY_AXIS_RIGHT_X, 1.0)

	_key(&"jump", KEY_SPACE)
	_pad_button(&"jump", JOY_BUTTON_A)

	_key(&"sprint", KEY_SHIFT)
	_pad_button(&"sprint", JOY_BUTTON_LEFT_STICK)

	_mouse(&"tether", MOUSE_BUTTON_RIGHT)
	_key(&"tether", KEY_E)
	_pad_axis(&"tether", JOY_AXIS_TRIGGER_RIGHT, 1.0)

	_key(&"climb", KEY_C)
	_pad_button(&"climb", JOY_BUTTON_X)

	_key(&"respawn", KEY_R)
	_pad_button(&"respawn", JOY_BUTTON_BACK)

	_key(&"help", KEY_H)
	_pad_button(&"help", JOY_BUTTON_DPAD_UP)

	_key(&"release_mouse", KEY_ESCAPE)


func _ensure(action: StringName) -> void:
	if not InputMap.has_action(action):
		InputMap.add_action(action, 0.25)


func _key(action: StringName, keycode: Key) -> void:
	_ensure(action)
	var e: InputEventKey = InputEventKey.new()
	e.physical_keycode = keycode
	InputMap.action_add_event(action, e)


func _mouse(action: StringName, button: MouseButton) -> void:
	_ensure(action)
	var e: InputEventMouseButton = InputEventMouseButton.new()
	e.button_index = button
	InputMap.action_add_event(action, e)


func _pad_button(action: StringName, button: JoyButton) -> void:
	_ensure(action)
	var e: InputEventJoypadButton = InputEventJoypadButton.new()
	e.button_index = button
	InputMap.action_add_event(action, e)


func _pad_axis(action: StringName, axis: JoyAxis, value: float) -> void:
	_ensure(action)
	var e: InputEventJoypadMotion = InputEventJoypadMotion.new()
	e.axis = axis
	e.axis_value = value
	InputMap.action_add_event(action, e)
