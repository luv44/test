extends Node3D
## Main scene script. Builds the Stage 1 test city, lighting, player, camera, HUD and
## rooftop gate challenges entirely from code. All art here is PLACEHOLDER (flat colours,
## procedural windows); see docs/ASSET_REGISTER.md.

const WALL_COLORS: Array[Color] = [
	Color(0.22, 0.25, 0.32), Color(0.30, 0.26, 0.24), Color(0.20, 0.30, 0.31),
	Color(0.33, 0.33, 0.37), Color(0.27, 0.22, 0.30), Color(0.55, 0.45, 0.30),
]

var city: CityLayout
var player: Player
var rig: CameraRig
var hud: Hud
var challenges: Challenges


func _ready() -> void:
	city = CityLayout.new()
	city.build()
	_build_environment()
	_build_ground()
	_build_buildings()
	player = Player.new()
	player.city = city
	add_child(player)
	player.global_position = city.spawn_position()
	player.last_safe_position = player.global_position
	rig = CameraRig.new()
	rig.target = player
	add_child(rig)
	player.cam = rig.camera
	rig.snap_to_target()
	challenges = Challenges.new()
	challenges.player = player
	add_child(challenges)
	challenges.setup(city, player.global_position)
	hud = Hud.new()
	hud.player = player
	hud.challenges = challenges
	add_child(hud)
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED


func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("release_mouse"):
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	elif event is InputEventMouseButton:
		var mb: InputEventMouseButton = event as InputEventMouseButton
		if mb.pressed and Input.mouse_mode != Input.MOUSE_MODE_CAPTURED:
			Input.mouse_mode = Input.MOUSE_MODE_CAPTURED


func _build_environment() -> void:
	var sky_mat: ProceduralSkyMaterial = ProceduralSkyMaterial.new()
	sky_mat.sky_top_color = Color(0.13, 0.20, 0.42)
	sky_mat.sky_horizon_color = Color(0.95, 0.55, 0.35)
	sky_mat.ground_horizon_color = Color(0.55, 0.38, 0.35)
	sky_mat.ground_bottom_color = Color(0.12, 0.12, 0.18)
	sky_mat.sun_angle_max = 18.0
	var sky: Sky = Sky.new()
	sky.sky_material = sky_mat
	var env: Environment = Environment.new()
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.ambient_light_energy = 0.9
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.glow_enabled = true
	env.glow_intensity = 0.6
	env.glow_bloom = 0.05
	env.fog_enabled = true
	env.fog_light_color = Color(0.85, 0.55, 0.45)
	env.fog_density = 0.0018
	var we: WorldEnvironment = WorldEnvironment.new()
	we.environment = env
	add_child(we)
	var sun: DirectionalLight3D = DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-24.0, -50.0, 0.0)
	sun.light_color = Color(1.0, 0.78, 0.55)
	sun.light_energy = 1.4
	sun.shadow_enabled = true
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS
	sun.directional_shadow_max_distance = 220.0
	add_child(sun)


func _build_ground() -> void:
	var extent: float = CityLayout.GRID * CityLayout.PITCH + 500.0
	var body: StaticBody3D = StaticBody3D.new()
	body.name = "Ground"
	body.collision_layer = 1
	var shape: CollisionShape3D = CollisionShape3D.new()
	var box: BoxShape3D = BoxShape3D.new()
	box.size = Vector3(extent, 2.0, extent)
	shape.shape = box
	shape.position = Vector3(0.0, -1.0, 0.0)
	body.add_child(shape)
	var asphalt: StandardMaterial3D = StandardMaterial3D.new()
	asphalt.albedo_color = Color(0.09, 0.09, 0.11)
	asphalt.roughness = 0.9
	var plane: MeshInstance3D = MeshInstance3D.new()
	var pm: PlaneMesh = PlaneMesh.new()
	pm.size = Vector2(extent, extent)
	plane.mesh = pm
	plane.material_override = asphalt
	body.add_child(plane)
	add_child(body)
	# Block slabs (visual only, top at y = 0.02) so streets read against the blocks.
	var slab_mat: StandardMaterial3D = StandardMaterial3D.new()
	slab_mat.albedo_color = Color(0.2, 0.2, 0.22)
	slab_mat.roughness = 0.95
	var half: float = (CityLayout.GRID - 1) * 0.5
	for bx in CityLayout.GRID:
		for bz in CityLayout.GRID:
			var park: bool = (bx == 2 and bz == 6) or (bx == 6 and bz == 2)
			var m: MeshInstance3D = MeshInstance3D.new()
			var bm: BoxMesh = BoxMesh.new()
			bm.size = Vector3(CityLayout.BLOCK, 0.4, CityLayout.BLOCK)
			m.mesh = bm
			var mat: StandardMaterial3D = slab_mat
			if park:
				mat = StandardMaterial3D.new()
				mat.albedo_color = Color(0.12, 0.3, 0.14)   # PLACEHOLDER park: flat green
			m.material_override = mat
			m.position = Vector3((bx - half) * CityLayout.PITCH, -0.18, (bz - half) * CityLayout.PITCH)
			m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			add_child(m)


func _build_buildings() -> void:
	var shader: Shader = load("res://shaders/building.gdshader")
	var mats: Array[ShaderMaterial] = []
	for c in WALL_COLORS:
		var sm: ShaderMaterial = ShaderMaterial.new()
		sm.shader = shader
		sm.set_shader_parameter("wall_color", Vector3(c.r, c.g, c.b))
		sm.set_shader_parameter("night", 0.45)
		mats.append(sm)
	var body: StaticBody3D = StaticBody3D.new()
	body.name = "Buildings"
	body.collision_layer = 1
	add_child(body)
	for i in city.count():
		var size: Vector3 = city.sizes[i]
		var ctr: Vector3 = city.centers[i]
		var mi: MeshInstance3D = MeshInstance3D.new()
		var bm: BoxMesh = BoxMesh.new()
		bm.size = size
		mi.mesh = bm
		mi.material_override = mats[city.styles[i]]
		mi.position = Vector3(ctr.x, size.y * 0.5, ctr.z)
		add_child(mi)
		var cs: CollisionShape3D = CollisionShape3D.new()
		var bs: BoxShape3D = BoxShape3D.new()
		bs.size = size
		cs.shape = bs
		cs.position = mi.position
		body.add_child(cs)
