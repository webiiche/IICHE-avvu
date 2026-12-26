'use client';

import { useEffect, useRef } from 'react';

const VERTEX = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FRAGMENT = `
precision highp float;
uniform vec2 size; uniform float time; uniform vec3 dye[5]; uniform vec4 drops[12];
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return v;}
void main(){
  vec2 uv=gl_FragCoord.xy/size.y;
  vec2 p=uv*1.5;
  for(int i=0;i<12;i++){vec4 d=drops[i];if(d.z<0.)continue;
    vec2 away=uv-d.xy;float r=length(away)+.0001;float edge=r-d.z*.34;
    p+=away/r*sin(edge*26.)*exp(-edge*edge*26.)*exp(-d.z*.9)*.22;}
  vec2 q=vec2(fbm(p+time*.045),fbm(p+vec2(5.2,1.3)-time*.035));
  vec2 s=vec2(fbm(p+2.3*q+vec2(1.7,9.2)+time*.05),fbm(p+2.3*q+vec2(8.3,2.8)-time*.04));
  float v=fbm(p+2.4*s);
  // Narrow steps keep the colours apart. Mixed over a wide band they turn grey.
  vec3 c=mix(dye[0],dye[1],smoothstep(.40,.56,v));
  c=mix(c,dye[3],smoothstep(.50,.60,s.y));
  c=mix(c,dye[2],smoothstep(.54,.64,q.x));
  for(int i=0;i<12;i++){vec4 d=drops[i];if(d.z<0.)continue;
    float r=length(uv-d.xy+(s-.5)*.34*min(1.,d.z*.7));float spread=.004+d.z*.035;
    float amount=exp(-r*r/spread)*exp(-d.z*.33);
    // The dye keeps a clear edge and breaks up. Fading it out would turn yellow on blue into brown.
    c=mix(c,d.w<.5?dye[4]:d.w<1.5?dye[1]:d.w<2.5?dye[3]:dye[2],smoothstep(.3,.42,amount*(.6+v)));}
  float fold=abs(fract(v*7.+s.x*2.)-.5)*2.;
  c*=.74+.4*smoothstep(0.,.9,fold);
  c+=pow(fold,14.)*.16;
  gl_FragColor=vec4(c,1.);
}`;

const LIFE = 9;

function rgb(hex: string): number[] {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
}

/** Coloured liquid behind the headline. It moves by itself, follows the pointer, and takes a drop of dye on a tap. */
export default function LiquidHero({ colours }: { colours: string[] }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const area = canvas?.parentElement;
    const gl = canvas?.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
    // Without WebGL the gradient behind the canvas stays.
    if (!canvas || !area || !gl) return;
    const program = gl.createProgram()!;
    for (const [type, code] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, code);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.bindAttribLocation(program, 0, 'p');
    gl.vertexAttribPointer(gl.getAttribLocation(program, 'p'), 2, gl.FLOAT, false, 0, 0);
    const at = (name: string) => gl.getUniformLocation(program, name);
    const uSize = at('size'), uTime = at('time'), uDrops = at('drops');
    gl.uniform3fv(at('dye'), colours.flatMap(rgb));

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const drops = Array.from({ length: 12 }, () => ({ x: 0, y: 0, born: -99, colour: 0 }));
    let next = 0;
    let clock = 20;
    let last = 0;
    let lastDrop = 0;
    let raf = 0;
    let visible = true;

    const draw = () => {
      gl.uniform2f(uSize, canvas.width, canvas.height);
      gl.uniform1f(uTime, clock);
      gl.uniform4fv(uDrops, drops.flatMap((d) => [d.x, d.y, clock - d.born < LIFE ? clock - d.born : -1, d.colour]));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const resize = () => {
      // Liquid is soft, so a small picture stretched over the area looks the same and is far less work.
      const scale = Math.min(0.6, 900 / area.clientWidth);
      canvas.width = Math.max(1, Math.round(area.clientWidth * scale));
      canvas.height = Math.max(1, Math.round(area.clientHeight * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
      draw();
    };
    const drop = (x: number, y: number) => {
      const box = area.getBoundingClientRect();
      drops[next % 12] = { x: (x - box.left) / box.height, y: 1 - (y - box.top) / box.height, born: clock, colour: next % 4 };
      next += 1;
      lastDrop = clock;
    };
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 30) return;
      clock += Math.min(0.06, (now - last) / 1000);
      // A drop falls by itself now and then, which shows what a tap does.
      if (clock - lastDrop > 4) {
        const box = area.getBoundingClientRect();
        drop(box.left + box.width * (0.35 + Math.random() * 0.6), box.top + box.height * (0.12 + Math.random() * 0.5));
      }
      last = now;
      draw();
    };
    const run = () => {
      cancelAnimationFrame(raf);
      if (!still && visible && !document.hidden) raf = requestAnimationFrame(loop);
    };

    let trail = { x: 0, y: 0 };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || Math.hypot(e.clientX - trail.x, e.clientY - trail.y) < 130) return;
      trail = { x: e.clientX, y: e.clientY };
      drop(e.clientX, e.clientY);
    };
    const onDown = (e: PointerEvent) => drop(e.clientX, e.clientY);

    resize();
    const box = area.getBoundingClientRect();
    if (!still) drop(box.left + box.width * 0.72, box.top + box.height * 0.36);
    const sizes = new ResizeObserver(resize);
    sizes.observe(area);
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      run();
    });
    seen.observe(area);
    if (!still) {
      area.addEventListener('pointermove', onMove, { passive: true });
      area.addEventListener('pointerdown', onDown, { passive: true });
    }
    document.addEventListener('visibilitychange', run);
    run();
    return () => {
      cancelAnimationFrame(raf);
      sizes.disconnect();
      seen.disconnect();
      area.removeEventListener('pointermove', onMove);
      area.removeEventListener('pointerdown', onDown);
      document.removeEventListener('visibilitychange', run);
    };
  }, [colours]);

  return <canvas ref={ref} aria-hidden className="lp-liquid" />;
}
