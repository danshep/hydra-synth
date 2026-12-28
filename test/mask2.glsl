
  precision xxx float;

  uniform float time;
  uniform vec2 resolution;
  varying vec2 uv;
  uniform sampler2D prevBuffer;


  vec4 shape(vec2 _st, float sides, float radius, float smoothing) {
    vec2 st = _st * 2. - 1.;
    // Angle and radius from the current pixel
    float a = atan(st.x,st.y)+3.1416;
    float r = (2.*3.1416)/sides;
    float d = cos(floor(.5+a/r)*r-a)*length(st);
    return vec4(vec3(1.0-smoothstep(radius,radius + smoothing + 0.0000001,d)), 1.0);
  }

  vec2 scrollY(vec2 _st, float scrollY, float speed) {
    _st.y += scrollY + time*speed;
    return fract(_st);
  }

  vec2 modulateScale(vec2 _st, vec4 _c0, float multiple, float offset) {
    vec2 xy = _st - vec2(0.5);
    xy*=(1.0/vec2(offset + multiple*_c0.r, offset + multiple*_c0.g));
    xy+=vec2(0.5);
    return xy;
  }

  vec4 gradient(vec2 _st, float speed) {
    return vec4(_st, sin(time*speed), 1.0);
  }

  vec4 g(vec4 _c0, float scale, float offset) {
    return vec4(_c0.g * scale + offset);
  }

  vec4 color(vec4 _c0, float r, float g, float b, float a) {
    vec4 c = vec4(r, g, b, a);
    vec4 pos = step(0.0, c); // detect whether negative
    // if > 0, return r * _c0
    // if < 0 return (1.0-r) * _c0
    return vec4(mix((1.0-_c0)*abs(c), c*_c0, pos));
  }

  float _luminance(vec3 rgb){
    const vec3 W = vec3(0.2125, 0.7154, 0.0721);
    return dot(rgb, W);
  }

  vec4 mask(vec4 _c0, vec4 _c1) {
    float a = _luminance(_c1.rgb);
    return vec4(_c0.rgb*a, a*_c0.a);
  }

  vec2 scale(vec2 _st, float amount, float xMult, float yMult, float offsetX, float offsetY) {
    vec2 xy = _st - vec2(offsetX, offsetY);
    xy*=(1.0/vec2(amount*xMult, amount*yMult));
    xy+=vec2(offsetX, offsetY);
    return xy;
  }

  vec4 mask_0(vec2 st) {
    return mask(color(shape(scrollY(modulateScale(st,color(g(gradient(st,0.),1.,0.),1.,0.,1.,1.),1.,1.),0.15,0.),4.,0.3,0.01),0.,1.,0.,1.),shape(st,4.,1.,0.01));
  }

  void main () {
    vec2 st = gl_FragCoord.xy/resolution.xy;

    gl_FragColor = mask_0(scale(st,1.,0.6666666666666666,0.5,0.5,0.5));
  }