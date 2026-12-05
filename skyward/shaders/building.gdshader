shader_type spatial;
// Original stylised tower shader (PLACEHOLDER-level look, no textures): painted wall colour
// plus a procedural window grid. Windows glow at night. World-space cells so every building
// uses the same grid without UVs.
uniform vec3 wall_color : source_color = vec3(0.25, 0.27, 0.33);
uniform vec3 window_color : source_color = vec3(1.0, 0.78, 0.45);
uniform float night : hint_range(0.0, 1.0) = 0.35;
uniform vec2 cell_size = vec2(3.2, 3.6);

varying vec3 wpos;
varying vec3 wnormal;

void vertex() {
	wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	wnormal = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);
}

void fragment() {
	float side = 1.0 - step(0.5, abs(wnormal.y));
	vec2 uv = vec2(wpos.x, wpos.y);
	if (abs(wnormal.x) > 0.5) {
		uv = vec2(wpos.z, wpos.y);
	}
	vec2 cell = uv / cell_size;
	vec2 f = fract(cell);
	float win = step(0.18, f.x) * step(f.x, 0.82) * step(0.22, f.y) * step(f.y, 0.78);
	float rnd = fract(sin(dot(floor(cell), vec2(12.9898, 78.233))) * 43758.5453);
	float lit = step(0.5, rnd);
	vec3 glass = mix(wall_color * 0.35, vec3(0.35, 0.5, 0.7), 0.3);
	ALBEDO = mix(wall_color, glass, win * side);
	ROUGHNESS = mix(0.85, 0.25, win * side);
	METALLIC = win * side * 0.3;
	EMISSION = window_color * win * side * lit * night * 1.6;
}
