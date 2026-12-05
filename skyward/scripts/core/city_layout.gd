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

# Tether pivot rules (mirrored in tools/verify_logic.py: keep in sync)
const ANCHOR_OFFSET: float = 4.0   # pivot is pushed this far out over the street from the roof edge
const ARC_MARGIN: float = 0.8
const ARC_MIN_Y: float = 4.0
const LOS_MARGIN: float = 0.3
const LOS_SLACK: float = 1.0
const CAND_POOL: int = 12
const WIDE_CONE: float = 0.1
const GATE0_OFFSETS: Array[float] = [18.0, 24.0, 30.0, 38.0, 46.0]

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


# ---- geometry queries (brute force over boxes; the city is small) ----

func point_in_building(p: Vector3, margin: float) -> bool:
	for i in centers.size():
		if absf(p.x - centers[i].x) < sizes[i].x * 0.5 + margin and absf(p.z - centers[i].z) < sizes[i].z * 0.5 + margin and p.y < sizes[i].y + margin:
			return true
	return false


## True if the segment a->b does not pass through any (expanded) building box. The last
## end_slack metres before b are ignored so an anchor sitting next to a roof edge is allowed.
func segment_clear(a: Vector3, b: Vector3, margin: float, end_slack: float) -> bool:
	var d: Vector3 = b - a
	var length: float = d.length()
	if length < 0.001:
		return true
	var t_end: float = maxf(0.0, 1.0 - end_slack / length)
	for i in centers.size():
		var lo: Vector3 = Vector3(centers[i].x - sizes[i].x * 0.5 - margin, -1.0, centers[i].z - sizes[i].z * 0.5 - margin)
		var hi: Vector3 = Vector3(centers[i].x + sizes[i].x * 0.5 + margin, sizes[i].y + margin, centers[i].z + sizes[i].z * 0.5 + margin)
		var t0: float = 0.0
		var t1: float = t_end
		var hit: bool = true
		for ax in 3:
			var da: float = d[ax]
			var aa: float = a[ax]
			if absf(da) < 1.0e-9:
				if aa < lo[ax] or aa > hi[ax]:
					hit = false
					break
			else:
				var ta: float = (lo[ax] - aa) / da
				var tb: float = (hi[ax] - aa) / da
				if ta > tb:
					var tmp: float = ta
					ta = tb
					tb = tmp
				t0 = maxf(t0, ta)
				t1 = minf(t1, tb)
				if t0 > t1:
					hit = false
					break
		if hit:
			return false
	return true


## Samples the pendulum arc (approach side, bottom, forward side) and rejects pivots whose
## arc scrapes the ground or enters a building.
func arc_clear(origin: Vector3, pivot: Vector3) -> bool:
	var rope: float = SwingMath.rope_length_for(origin.distance_to(pivot))
	var hx: float = pivot.x - origin.x
	var hz: float = pivot.z - origin.z
	var hl: float = sqrt(hx * hx + hz * hz)
	if hl < 0.001:
		return true
	hx /= hl
	hz /= hl
	var dy: float = origin.y - pivot.y
	var th0: float = absf(atan2(-hl, -dy))
	for k: int in [-2, -1, 0, 1, 2, 3]:
		var th: float = th0 * float(k) / 3.0
		var q: Vector3 = Vector3(pivot.x + hx * rope * sin(th), pivot.y - rope * cos(th), pivot.z + hz * rope * sin(th))
		if q.y < ARC_MIN_Y or point_in_building(q, ARC_MARGIN):
			return false
	return true


## Tether pivots ranked best-first. A pivot is a rooftop corner/edge point pushed
## ANCHOR_OFFSET metres out over the street (so arcs do not end in the anchor building's face).
## origin: player position. aim: normalised camera forward. Candidates must be above the
## player, in a cone around the aim (wide-cone fallback if none), not carry the swing into
## the face, have line of sight (box test) and a clear predicted arc.
func rank_anchors(origin: Vector3, aim: Vector3, max_range: float = 95.0, min_rise: float = 5.0, cone_cos: float = 0.45, limit: int = 4) -> PackedVector3Array:
	var r: PackedVector3Array = _rank_pass(origin, aim, max_range, min_rise, cone_cos, limit)
	if r.is_empty():
		r = _rank_pass(origin, aim, max_range, min_rise, WIDE_CONE, limit)
	return r


func _rank_pass(origin: Vector3, aim: Vector3, max_range: float, min_rise: float, cone_cos: float, limit: int) -> PackedVector3Array:
	var pts: PackedVector3Array = PackedVector3Array()
	var scs: PackedFloat32Array = PackedFloat32Array()
	for i in centers.size():
		var c: Vector3 = centers[i]
		if Vector2(c.x - origin.x, c.z - origin.z).length() > max_range + 30.0:
			continue
		var top: float = sizes[i].y
		if top < origin.y + min_rise:
			continue
		var hx: float = sizes[i].x * 0.5
		var hz: float = sizes[i].z * 0.5
		for sx: float in [-1.0, 0.0, 1.0]:
			for sz: float in [-1.0, 0.0, 1.0]:
				if sx == 0.0 and sz == 0.0:
					continue
				var out: Vector3 = Vector3(sx, 0.0, sz).normalized()
				var p: Vector3 = Vector3(c.x + sx * hx + out.x * ANCHOR_OFFSET, top, c.z + sz * hz + out.z * ANCHOR_OFFSET)
				var to: Vector3 = p - origin
				var d: float = to.length()
				if d > max_range or d < 6.0:
					continue
				if p.y - SwingMath.rope_length_for(d) < ARC_MIN_Y:
					continue   # rope too long for this pivot height: the arc would scrape the ground
				var align: float = to.normalized().dot(aim)
				if align < cone_cos:
					continue
				var hdir: Vector3 = Vector3(to.x, 0.0, to.z).normalized()
				if hdir.dot(out) < -0.35:
					continue   # the swing would carry us into this face
				pts.append(p)
				scs.append(align * 2.0 - absf(d - 45.0) / 90.0)
	var result: PackedVector3Array = PackedVector3Array()
	for _n in mini(CAND_POOL, pts.size()):
		var bi: int = 0
		var bs: float = -1.0e9
		for k in scs.size():
			if scs[k] > bs:
				bs = scs[k]
				bi = k
		var cand: Vector3 = pts[bi]
		scs[bi] = -1.0e9
		if segment_clear(origin, cand, LOS_MARGIN, LOS_SLACK) and arc_clear(origin, cand):
			result.append(cand)
			if result.size() >= limit:
				break
	return result


## Spawn on a mid-height roof (60..110 m from the Spindle, under 100 m) chosen so that the
## most jump-off headings (+x,-x,+z,-z) have a usable anchor, ties broken toward ~70 m high.
func spawn_position() -> Vector3:
	var best: int = -1
	var best_score: float = -1.0e9
	var headings: Array[Vector3] = [Vector3(1, 0, 0), Vector3(-1, 0, 0), Vector3(0, 0, 1), Vector3(0, 0, -1)]
	for i in centers.size():
		var d: float = Vector2(centers[i].x, centers[i].z).length()
		if d <= 60.0 or d >= 110.0 or sizes[i].y >= 100.0:
			continue
		var top: float = sizes[i].y
		var cover: int = 0
		for h in headings:
			var o: Vector3 = Vector3(centers[i].x + h.x * 18.0, top - 3.0, centers[i].z + h.z * 18.0)
			if not rank_anchors(o, Vector3(h.x, 0.5, h.z).normalized()).is_empty():
				cover += 1
		var score: float = float(cover) * 100.0 - absf(top - 70.0)
		if score > best_score:
			best_score = score
			best = i
	return roof_point(best) + Vector3(0.0, 1.5, 0.0)


## Rooftop gate routes for the traversal challenges. Gate 0 floats 4 m above the start roof
## level, 18+ m out along the heading (first offset that is clear of buildings), so each route
## has its own start gate away from the spawn. Later gates hover 9 m above successive roofs:
## greedy pick of the next roof 26..84 m away, within 60 degrees of the heading, <= 45 m higher.
func build_route(start_index: int, heading: Vector3, gates: int) -> PackedVector3Array:
	var route: PackedVector3Array = PackedVector3Array()
	var cur: int = start_index
	var used: Dictionary = {cur: true}
	var dir: Vector3 = Vector3(heading.x, 0.0, heading.z).normalized()
	var rp: Vector3 = roof_point(cur)
	var g0: Vector3 = rp + dir * GATE0_OFFSETS[GATE0_OFFSETS.size() - 1] + Vector3(0.0, 4.0, 0.0)
	for off: float in GATE0_OFFSETS:
		var cand: Vector3 = rp + dir * off + Vector3(0.0, 4.0, 0.0)
		if not point_in_building(cand, 3.0):
			g0 = cand
			break
	route.append(g0)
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
