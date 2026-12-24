// The shining background: one slow, flowing sheet of light behind every page.
// It changes colour with the story, follows the pointer softly and moves a little faster while scrolling.
(() => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = document.createElement("canvas");
  canvas.id = "sky"; canvas.setAttribute("aria-hidden", "true");
  document.body.prepend(canvas);
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });

  // green, blue, light: how much of each colour a mood carries
  const MOODS = { night: [.12, .55, .55], blue: [.1, 1, .85], leaf: [1, .3, .85], aurora: [.6, .85, 1], dawn: [.45, 1, 1.15] };
  const now = [...MOODS.night]; let goal = MOODS.night;
  window.setMood = (name) => { goal = MOODS[name] || goal; };
  if (!gl) return; // the CSS gradient behind the canvas stays as the fallback

  const VERT = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
  const FRAG = `
precision highp float;
uniform vec2 size; uniform float t; uniform vec3 mood; uniform vec2 mouse; uniform float drift;
float grain(vec2 v){return fract(sin(dot(v,vec2(12.9898,78.233)))*43758.5453);}
void main(){
  vec2 uv=gl_FragCoord.xy/size;
  vec2 p=(gl_FragCoord.xy-.5*size)/min(size.x,size.y)*1.55;
  p.y+=drift;
  p+=(mouse-.5)*.16;
  vec2 q=p;
  // fold the sheet over itself a few times
  for(float i=1.;i<5.;i++){
    q.x+=.62/i*sin(i*1.35*q.y+t*.32+i*1.7);
    q.y+=.55/i*cos(i*1.2*q.x-t*.26+i*2.3);
  }
  float a=.5+.5*sin(q.x*1.5+q.y*.7);
  float b=.5+.5*sin(q.y*1.7-q.x*.5+1.3);
  float fold=sin(q.x*2.6+q.y*2.1+t*.15);
  float sheen=pow(.5+.5*fold,7.);
  float crest=pow(.5+.5*fold,46.);
  vec3 deep=vec3(.008,.035,.13);
  vec3 blue=vec3(.03,.21,.72);
  vec3 sky=vec3(.12,.47,.98);
  vec3 leaf=vec3(.17,.55,.05);
  vec3 lime=vec3(.55,.92,.32);
  vec3 c=deep;
  c=mix(c,blue,a*a*.85*mood.y);
  c=mix(c,leaf,smoothstep(.35,1.,b)*.9*mood.x);
  c+=mix(sky,lime,clamp(b*mood.x*1.25,0.,1.))*sheen*.6*mood.z;
  float d=distance(uv,mouse);
  c+=mix(sky,lime,mood.x)*.1*exp(-d*d*9.);
  // keep it dark enough for white text everywhere
  vec3 lin=c*c;
  float L=dot(lin,vec3(.2126,.7152,.0722));
  c*=sqrt(min(1.,(.075+.075*(1.-exp(-L*7.)))/max(L,.0001)));
  // satin shine along the top of each fold
  c+=mix(vec3(.42,.72,1.),vec3(.8,1.,.62),clamp(b*mood.x,0.,1.))*crest*.22*mood.z*(.45+.55*sin(q.x*1.1-t*.5)*sin(q.x*1.1-t*.5));
  L=dot(c*c,vec3(.2126,.7152,.0722)); c*=sqrt(min(1.,.155/max(L,.0001)));
  c+=(grain(gl_FragCoord.xy+fract(t))-.5)*.018;
  gl_FragColor=vec4(c,1.);
}`;
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, make(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(prog)); canvas.remove(); return; }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(["size", "t", "mood", "mouse", "drift"].map((n) => [n, gl.getUniformLocation(prog, n)]));

  const fit = () => {
    const k = innerWidth < 800 ? .5 : .6; // soft shapes do not need full resolution
    canvas.width = Math.round(innerWidth * k); canvas.height = Math.round(innerHeight * k);
    gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(u.size, canvas.width, canvas.height);
  };
  addEventListener("resize", fit); fit();
  let mx = .7, my = .6, tx = mx, ty = my, time = 20, last = 0, seen = scrollY;
  addEventListener("pointermove", (e) => { tx = e.clientX / innerWidth; ty = 1 - e.clientY / innerHeight; }, { passive: true });
  const draw = () => {
    gl.uniform1f(u.t, time); gl.uniform3f(u.mood, ...now); gl.uniform2f(u.mouse, mx, my); gl.uniform1f(u.drift, -scrollY / innerHeight * .16);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const loop = (ms) => {
    requestAnimationFrame(loop);
    if (document.hidden || ms - last < 30) return;
    const dt = Math.min(.1, (ms - last) / 1000); last = ms;
    const speed = Math.min(2.5, Math.abs(scrollY - seen) / 60); seen = scrollY;
    time += dt * (1 + speed);
    mx += (tx - mx) * .05; my += (ty - my) * .05;
    now.forEach((v, i) => { now[i] = v + (goal[i] - v) * .045; });
    draw();
  };
  if (calm) { window.setMood = (name) => { (MOODS[name] || []).forEach((v, i) => { now[i] = v; }); draw(); }; draw(); addEventListener("resize", draw); }
  else requestAnimationFrame(loop);
})();
