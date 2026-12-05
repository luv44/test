class_name SwingMath
extends RefCounted
## Pure swing maths (no nodes, no physics server) so it can be unit tested headless
## and mirrored line-for-line in tools/verify_logic.py.
##
## Model: a tether is a one-sided rope. When the body is farther from the anchor than
## rope_len, the outward radial velocity is removed (tension) and a capped corrective
## velocity pulls it back toward the rope length. When slack, nothing happens.

const GRAVITY: float = 24.0
const MAX_SPEED: float = 62.0
const STRETCH_GAIN: float = 6.0     # 1/s : how quickly stretch error is pulled out
const STRETCH_CAP: float = 18.0     # m/s : maximum corrective speed (keeps the yank readable)
const ROPE_FRACTION: float = 0.90   # rope length as a fraction of attach distance
const MIN_ROPE: float = 8.0


static func rope_length_for(distance: float) -> float:
	return maxf(distance * ROPE_FRACTION, MIN_ROPE)


## Remove outward radial speed and pull back toward rope_len. Returns the new velocity.
static func constrain_velocity(pos: Vector3, vel: Vector3, anchor: Vector3, rope_len: float) -> Vector3:
	var offset: Vector3 = pos - anchor
	var dist: float = offset.length()
	if dist < 0.001 or dist < rope_len:
		return vel
	var dir: Vector3 = offset / dist
	var radial: float = vel.dot(dir)             # + = moving away from the anchor
	var pull: float = minf((dist - rope_len) * STRETCH_GAIN, STRETCH_CAP)
	# SET (never add) the radial speed: at most -pull inward. Adding every step would
	# accumulate inward speed and turn the attach into a launcher (found by the Python sim).
	if radial > -pull:
		return vel - dir * (radial + pull)
	return vel


## Add a pump along the current direction of travel, kept in the tangent plane.
static func pump_velocity(pos: Vector3, vel: Vector3, anchor: Vector3, strength: float, accel: float, dt: float) -> Vector3:
	if strength <= 0.0:
		return vel
	var speed: float = vel.length()
	if speed < 0.5:
		return vel
	var radial: Vector3 = (pos - anchor).normalized()
	var tangent: Vector3 = vel - radial * vel.dot(radial)
	if tangent.length() < 0.001:
		return vel
	return vel + tangent.normalized() * accel * strength * dt


static func clamp_speed(vel: Vector3) -> Vector3:
	return vel.limit_length(MAX_SPEED)


## One integration step of a swinging point mass (used by tests; the player does the
## same operations but lets move_and_slide() do the position update).
## Returns [new_pos, new_vel].
static func step(pos: Vector3, vel: Vector3, anchor: Vector3, rope_len: float, dt: float, pump_strength: float = 0.0, pump_accel: float = 0.0) -> Array[Vector3]:
	var v: Vector3 = vel + Vector3(0.0, -GRAVITY, 0.0) * dt
	v = constrain_velocity(pos, v, anchor, rope_len)
	v = pump_velocity(pos, v, anchor, pump_strength, pump_accel, dt)
	v = clamp_speed(v)
	var out: Array[Vector3] = [pos + v * dt, v]
	return out


## Velocity on release: keep momentum, add a small upward kick when moving fast.
static func release_velocity(vel: Vector3) -> Vector3:
	var speed: float = vel.length()
	if speed < 8.0:
		return vel
	return vel + Vector3.UP * minf(speed * 0.12, 5.0)
