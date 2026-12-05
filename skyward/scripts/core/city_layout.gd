class_name CityLayout
extends RefCounted
## Deterministic city data. No nodes: just numbers, so it can be tested headless and
## mirrored in tools/verify_logic.py. Uses an integer hash (not RandomNumberGenerator)
## so the Python mirror produces the identical city.
##
## Coordinates: X/Z ground plane, Y up. City is centred on the origin.

const GRID: int = 9               # blocks per side
const PITCH: float = 80.0         # block centre to block centre
const BLOCK: float = 56.0         # block footprint (rest is street)
const LOT: float = 27.0           # 2x2 lots per block, 2 m alley between
const ALLEY: float = 2.0
const SEED: int = 7

var centers: PackedVector3Array = PackedVector3Array()   # x, 0, z of footprint centre
var sizes: PackedVector3Array = PackedVector3Array()     # width(x), height(y), depth(z)
var styles: PackedInt32Array = PackedInt32Array()        # 0..5 palette index


static func hash01(a: int, b: int, c: int) -> float:
	var x: int = ((a * 73856093) ^ (b * 19349663) ^ (c * 83492791)) & 0xFFFFFFFF
	x = ((((x >> 16) ^ x) * 0x45d9f3b) & 0xFFFFFFFF)
	x = ((((x >> 16) ^ x) * 0x45d9f3b) & 0xFFFFFFFF)
	x = (x >> 16) ^ x
	return float(x & 0xFFFF) / 65535.0


func build() -> void:
	centers.clear()
	sizes.clear()
	styles.clear()
	var half: float = (GRID - 1) * 0.5
	for bx in GRID:
		for bz in GRID:
			# Park blocks stay empty (open sky, a landing-free gap that rewards swinging over it).
			if (bx == 2 and bz == 6) or (bx == 6 and bz == 2):
				continue
			var cx: float = (bx - half) * PITCH
			var cz: float = (bz - half) * PITCH
			var dist_from_centre: float = Vector2(bx - half, bz - half).length() / (half * 1.4143)
			var tall: float = 1.0 - clampf(dist_from_centre, 0.0, 1.0)
			for lx in 2:
				for lz in 2:
					var key: int = bx * 1000 + bz * 10 + lx * 2 + lz
					var fx: float = LOT * (0.72 + 0.28 * hash01(key, SEED, 1))
					var fz: float = LOT * (0.72 + 0.28 * hash01(key, SEED, 2))
					var h: float = lerpf(22.0, 130.0, tall) * (0.55 + 0.75 * hash01(key, SEED, 3))
					h = maxf(14.0, roundf(h / 2.0) * 2.0)
					var ox: float = (lx - 0.5) * (LOT + ALLEY)
					var oz: float = (lz - 0.5) * (LOT + ALLEY)
					centers.append(Vector3(cx + ox, 0.0, cz + oz))
					sizes.append(Vector3(fx, h, fz))
					styles.append(int(hash01(key, SEED, 4) * 5.999))
	# Landmark: the Spindle, a tall tower on the centre block replacing its four lots.
	_replace_centre_block_with_landmark()


func _replace_centre_block_with_landmark() -> void:
	var keep_c: PackedVector3Array = PackedVector3Array()
	var keep_s: PackedVector3Array = PackedVector3Array()
	var keep_t: PackedInt32Array = PackedInt32Array()
	for i in centers.size():
		if absf(centers[i].x) < PITCH * 0.5 and absf(centers[i].z) < PITCH * 0.5:
			continue
		keep_c.append(centers[i])
		keep_s.append(sizes[i])
		keep_t.append(styles[i])
	centers = keep_c
	sizes = keep_s
	styles = keep_t
	centers.append(Vector3(0.0, 0.0, 0.0))
	sizes.append(Vector3(30.0, 230.0, 30.0))
	styles.append(5)


func count() -> int:
	return centers.size()


func roof_point(i: int) -> Vector3:
	return Vector3(centers[i].x, sizes[i].y, centers[i].z)


## Spawn on a mid-height roof (closest to 80 m) 60..110 m from the Spindle, so taller
## roofs exist nearby to tether to after the first jump.
func spawn_position() -> Vector3:
	var best: int = -1
	var best_err: float = 1.0e9
	for i in centers.size():
		var d: float = Vector2(centers[i].x, centers[i].z).length()
		if d > 60.0 and d < 110.0 and sizes[i].y < 100.0:
			var err: float = absf(sizes[i].y - 80.0)
			if err < best_err:
				best_err = err
				best = i
	return roof_point(best) + Vector3(0.0, 1.5, 0.0)


## Rooftop-edge candidate points (corners + edge midpoints) ranked best-first for a tether.
## origin: player position. aim: normalised camera forward. Candidates must be above the
## player, in front of the aim within a cone, and within max_range.
func rank_anchors(origin: Vector3, aim: Vector3, max_range: float = 95.0, min_rise: float = 5.0, cone_cos: float = 0.45, limit: int = 4) -> PackedVector3Array:
	var scored: Array[Vector4] = []   # xyz = point, w = score
	for i in centers.size():
		var c: Vector3 = centers[i]
		if Vector2(c.x - origin.x, c.z - origin.z).length() > max_range + 30.0:
			continue
		var top: float = sizes[i].y
		if top < origin.y + min_rise:
			continue
		var hx: float = sizes[i].x * 0.5
		var hz: float = sizes[i].z * 0.5
		for sx in [-1.0, 0.0, 1.0]:
			for sz in [-1.0, 0.0, 1.0]:
				if sx == 0.0 and sz == 0.0:
					continue
				var p: Vector3 = Vector3(c.x + sx * hx, top, c.z + sz * hz)
				var to: Vector3 = p - origin
				var d: float = to.length()
				if d > max_range or d < 6.0:
					continue
				var align: float = to.normalized().dot(aim)
				if align < cone_cos:
					continue
				# Prefer well aligned, mid-distance anchors that give a long arc.
				var score: float = align * 2.0 - absf(d - 45.0) / 90.0
				scored.append(Vector4(p.x, p.y, p.z, score))
	scored.sort_custom(func(a: Vector4, b: Vector4) -> bool: return a.w > b.w)
	var out: PackedVector3Array = PackedVector3Array()
	for k in mini(limit, scored.size()):
		out.append(Vector3(scored[k].x, scored[k].y, scored[k].z))
	return out


## Rooftop gate routes for the traversal challenges. Each route is a list of gate centres
## hovering above successive rooftops. Greedy: from the current roof pick the next roof
## 26..84 m away, within 60 degrees of the heading, and no more than 45 m higher.
func build_route(start_index: int, heading: Vector3, gates: int) -> PackedVector3Array:
	var route: PackedVector3Array = PackedVector3Array()
	var cur: int = start_index
	var used: Dictionary = {cur: true}
	var dir: Vector3 = Vector3(heading.x, 0.0, heading.z).normalized()
	route.append(roof_point(cur) + Vector3(0.0, 9.0, 0.0))
	for _g in gates - 1:
		var best: int = -1
		var best_score: float = -1.0e9
		for j in centers.size():
			if used.has(j):
				continue
			var d3: Vector3 = Vector3(centers[j].x - centers[cur].x, 0.0, centers[j].z - centers[cur].z)
			var d: float = d3.length()
			if d < 26.0 or d > 84.0:
				continue
			var align: float = d3.normalized().dot(dir)
			if align < 0.5:
				continue
			if sizes[j].y > sizes[cur].y + 45.0:
				continue
			var score: float = align * 3.0 + hash01(j, SEED, 9) - absf(sizes[j].y - sizes[cur].y) / 80.0
			if score > best_score:
				best_score = score
				best = j
		if best < 0:
			break
		used[best] = true
		var nd: Vector3 = Vector3(centers[best].x - centers[cur].x, 0.0, centers[best].z - centers[cur].z).normalized()
		dir = (dir * 0.5 + nd * 0.5).normalized()
		cur = best
		route.append(roof_point(cur) + Vector3(0.0, 9.0, 0.0))
	return route


## Index of the roof closest to a world point (used to start routes near the spawn).
func nearest_building(p: Vector3) -> int:
	var best: int = 0
	var best_d: float = 1.0e12
	for i in centers.size():
		var d: float = Vector2(centers[i].x - p.x, centers[i].z - p.z).length_squared()
		if d < best_d:
			best_d = d
			best = i
	return best
