"use client";

import { useEffect, useRef } from "react";

// Le même satin rose que le site (EPCoaching/assets/js/ep.js) : un tissu
// calculé, sans image ni bibliothèque. En dessous, un dégradé CSS suffit si
// WebGL manque ; avec « moins d'animations », une seule image fixe.

const FRAG = `precision mediump float;uniform vec2 r;uniform float t,n;uniform vec2 m;
float h(vec2 p){p=mat2(.86,.5,-.5,.86)*p;float w=sin(p.x*1.5+t*.13+1.3*sin(p.y*1.1+t*.1));p.x+=.5*w;
return sin(p.x*2.7+1.7*sin(p.y*1.5-t*.09))*.55+sin(p.x*5.6+p.y*1.9+1.4*sin(p.y*2.7+t*.11))*.2+sin(p.x*11.-p.y*2.6+w*2.2)*.045;}
void main(){vec2 p=(gl_FragCoord.xy-.5*r)/min(r.x,r.y)*1.55;float e=.012,a=h(p),x=(h(p+vec2(e,0.))-a)/e,y=(h(p+vec2(0.,e))-a)/e;
vec3 N=normalize(vec3(-x*.5,-y*.5,1.)),L=normalize(vec3(-.45+m.x*.5,.62+m.y*.4,.72));
float d=max(dot(N,L),0.),s=pow(max(dot(N,normalize(L+vec3(0.,0.,1.))),0.),26.);
vec3 j=mix(vec3(.85,.47,.58),vec3(.985,.8,.845),smoothstep(.2,.95,d))+vec3(1.,.95,.96)*s*.24;
vec3 k=mix(vec3(.13,.02,.07),vec3(.55,.12,.29),smoothstep(.2,1.,d))+vec3(1.,.55,.7)*s*.3;
gl_FragColor=vec4(mix(j,k,n),1.);}`;

/** `night` : satin foncé. Sans réglage, il suit le fond choisi dans l'appli. */
export default function Satin({ night }: { night?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current;
    const g = c?.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
    if (!c || !g) return;
    const shader = (type: number, src: string) => {
      const s = g.createShader(type)!;
      g.shaderSource(s, src);
      g.compileShader(s);
      return s;
    };
    const p = g.createProgram()!;
    g.attachShader(p, shader(g.VERTEX_SHADER, "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}"));
    g.attachShader(p, shader(g.FRAGMENT_SHADER, FRAG));
    g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS)) return;
    g.useProgram(p);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
    const at = g.getAttribLocation(p, "a");
    g.enableVertexAttribArray(at);
    g.vertexAttribPointer(at, 2, g.FLOAT, false, 0, 0);
    const [uR, uT, uM] = ["r", "t", "m"].map((k) => g.getUniformLocation(p, k));
    g.uniform1f(g.getUniformLocation(p, "n"), night ?? !document.documentElement.hasAttribute("data-theme") ? 1 : 0);

    let id = 0, last = 0, shown = false, mx = 0, my = 0, cx = 0, cy = 0;
    const size = () => {
      const k = Math.min(1, 900 / Math.max(1, c.clientWidth));
      c.width = Math.round(c.clientWidth * k);
      c.height = Math.round(c.clientHeight * k);
      g.viewport(0, 0, c.width, c.height);
      g.uniform2f(uR, c.width, c.height);
    };
    const draw = (t: number) => {
      cx += (mx - cx) * 0.05;
      cy += (my - cy) * 0.05;
      g.uniform1f(uT, 8 + t / 1000);
      g.uniform2f(uM, cx, cy);
      g.drawArrays(g.TRIANGLES, 0, 3);
    };
    const loop = (t: number) => {
      id = shown ? requestAnimationFrame(loop) : 0;
      if (t - last < 32) return;
      last = t;
      draw(t);
    };
    const resize = () => { size(); draw(last); };
    const move = (e: PointerEvent) => { mx = (e.clientX / innerWidth) * 2 - 1; my = 1 - (e.clientY / innerHeight) * 2; };
    resize();
    c.dataset.ok = "";
    window.addEventListener("resize", resize);
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const seen = new IntersectionObserver(([e]) => { shown = e.isIntersecting; if (shown && !id) id = requestAnimationFrame(loop); });
    if (!still) { seen.observe(c); window.addEventListener("pointermove", move, { passive: true }); }
    return () => {
      shown = false;
      cancelAnimationFrame(id);
      seen.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", move);
    };
  }, [night]);

  return <canvas ref={ref} className="lp-satin" aria-hidden />;
}
