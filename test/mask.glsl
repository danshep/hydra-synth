
  precision xxx float;

  uniform float time;
  uniform vec2 resolution;
  varying vec2 uv;
  uniform sampler2D prevBuffer;


  vec4 osc(vec2 _st, float frequency, float sync, float offset) {
    vec2 st = _st;
    float r = sin((st.x-offset/frequency+time*sync)*frequency)*0.5  + 0.5;
    float g = sin((st.x+time*sync)*frequency)*0.5 + 0.5;
    float b = sin((st.x+offset/frequency+time*sync)*frequency)*0.5  + 0.5;
    return vec4(r, g, b, 1.0);
  }

  float _luminance(vec3 rgb){
    const vec3 W = vec3(0.2125, 0.7154, 0.0721);
    return dot(rgb, W);
  }

  vec4 thresh(vec4 _c0, float threshold, float tolerance) {
    return vec4(vec3(smoothstep(threshold-(tolerance+0.0000001), threshold+(tolerance+0.0000001), _luminance(_c0.rgb))), _c0.a);
  }

  vec4 mask(vec4 _c0, vec4 _c1) {
    float a = _luminance(_c1.rgb);
    return vec4(_c0.rgb*a, a*_c0.a);
  }

  vec4 shape(vec2 _st, float sides, float radius, float smoothing) {
    vec2 st = _st * 2. - 1.;
    // Angle and radius from the current pixel
    float a = atan(st.x,st.y)+3.1416;
    float r = (2.*3.1416)/sides;
    float d = cos(floor(.5+a/r)*r-a)*length(st);
    return vec4(vec3(1.0-smoothstep(radius,radius + smoothing + 0.0000001,d)), 1.0);
  }

  void main () {
    vec2 st = gl_FragCoord.xy/resolution.xy;

    gl_FragColor = mask(thresh(osc(st,60.,0.,0.),0.5,0.04),shape(st,999.,0.6,0.01));
  }