// Signature backdrops drawn by one small WebGL shader each, in the site's own palette. No library. They keep the canvas
// budget in gpu.ts (start in view after first paint, capped pixel ratio, stop off-screen and in a hidden tab, one still
// frame under reduced motion, a CSS gradient on weak devices or without WebGL). Put them in a `relative overflow-hidden`
// parent; content goes above them. Never two in view.
import { useRef } from "react"
import { cn } from "@/lib/utils"
import { useMotionTokens } from "./motion"
import { shaderRun, useCanvasLoop, useGlContext } from "./gpu"

const NOISE = `float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}`

// Four colour points drift on slow Lissajous paths over a warped plane; Gaussian weights blend them like a mesh
// gradient (the Stripe look), and a fine grain keeps the bands from stepping.
const MESH = `precision mediump float;
uniform vec2 r;uniform float t;uniform vec3 bg;uniform vec3 pa;uniform vec3 ac;
${NOISE}
void main(){vec2 uv=gl_FragCoord.xy/r;float asp=r.x/r.y;vec2 p=vec2(uv.x*asp,uv.y);float s=t*.05;
p+=.16*vec2(n(p*1.6+vec2(s,-s)),n(p*1.6+vec2(-s,s*.8)+7.))-.08;
p+=.05*vec2(sin(p.y*4.+s*3.),cos(p.x*3.5-s*2.));
vec3 mid=mix(mix(pa,ac,.5),bg,.25);
vec2 q0=vec2((.15+.12*sin(s*1.3))*asp,.85+.1*cos(s*1.1));
vec2 q1=vec2((.8+.12*cos(s*.9))*asp,.75+.15*sin(s*1.4));
vec2 q2=vec2((.65+.2*sin(s*.7+2.))*asp,.15+.12*cos(s*1.2));
vec2 q3=vec2((.25+.15*cos(s*1.1+1.))*asp,.25+.15*sin(s*.8));
float w0=exp(-dot(p-q0,p-q0)*3.2);float w1=exp(-dot(p-q1,p-q1)*3.);float w2=exp(-dot(p-q2,p-q2)*3.4);float w3=exp(-dot(p-q3,p-q3)*2.6)+.08;
vec3 col=(pa*w0+ac*w1+mid*w2+bg*w3*1.6)/(w0+w1+w2+w3*1.6);
col+=(h(gl_FragCoord.xy+fract(t))-.5)*.035;gl_FragColor=vec4(col,1.);}`

// Rays fan down from a light just above the top edge: angular noise makes uneven shafts that breathe slowly, a soft
// glow sits at the source, and everything falls off with distance into the page colour.
const RAYS = `precision mediump float;
uniform vec2 r;uniform float t;uniform vec3 bg;uniform vec3 pa;
${NOISE}
void main(){vec2 uv=gl_FragCoord.xy/r;float asp=r.x/r.y;vec2 d=vec2((uv.x-.5)*asp,uv.y-1.12);
float a=atan(d.x,-d.y);float dist=length(d);float s=t*.08;
float rays=n(vec2(a*9.,s))*.6+n(vec2(a*23.+3.,s*1.7))*.4;rays=smoothstep(.35,.95,rays);
float cone=smoothstep(1.05,.15,abs(a));float fall=exp(-dist*1.35);
float glow=exp(-length(vec2((uv.x-.5)*asp*.7,uv.y-1.))*3.2);
float k=clamp(rays*cone*fall*.95+glow*.55,0.,1.);
vec3 col=mix(bg,pa,k*.85);col+=(h(gl_FragCoord.xy+fract(t))-.5)*.02;gl_FragColor=vec4(col,1.);}`

/**
 * A moving mesh gradient of four palette colours (primary, accent, a mid blend and the page colour) with soft grain:
 * the Stripe hero look. `speed` scales the drift (calm sites move at half). Reduced motion: one still frame. Phones:
 * the same at pixel ratio 1. Weak devices: a CSS gradient in the same colours.
 */
export function MeshGradient({ className, speed = 1 }: { className?: string; speed?: number }) {
  const t = useMotionTokens()
  const ref = useRef<HTMLCanvasElement>(null)
  const glRef = useGlContext()
  const k = speed * (t.personality === "calm" ? 0.5 : t.personality === "bold" ? 1.4 : 1)
  const state = useCanvasLoop(ref, (canvas) => shaderRun(canvas, MESH, { bg: "--background", pa: "--primary", ac: "--accent" }, k, glRef), {
    reduced: t.paused,
    needsGpu: true,
    deps: [k],
  })
  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className={cn("pointer-events-none absolute inset-0 -z-10 h-full w-full transition-opacity duration-700", state === "idle" ? "opacity-0" : "opacity-100", className)}
      style={{
        background:
          "radial-gradient(60% 70% at 15% 15%, hsl(var(--primary) / 0.75), transparent 70%), radial-gradient(55% 65% at 85% 25%, hsl(var(--accent)), transparent 70%), radial-gradient(60% 60% at 60% 90%, hsl(var(--primary) / 0.35), transparent 70%), hsl(var(--background))",
      }}
    />
  )
}

/**
 * Volumetric light rays fanning down from the top in the primary colour over the page colour: a stage light behind a
 * launch headline. Reduced motion: one still frame. Phones: the same at pixel ratio 1. Weak devices: a soft CSS cone.
 */
export function LightRays({ className, speed = 1 }: { className?: string; speed?: number }) {
  const t = useMotionTokens()
  const ref = useRef<HTMLCanvasElement>(null)
  const glRef = useGlContext()
  const k = speed * (t.personality === "calm" ? 0.5 : 1)
  const state = useCanvasLoop(ref, (canvas) => shaderRun(canvas, RAYS, { bg: "--background", pa: "--primary" }, k, glRef), {
    reduced: t.paused,
    needsGpu: true,
    deps: [k],
  })
  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className={cn("pointer-events-none absolute inset-0 -z-10 h-full w-full transition-opacity duration-700", state === "idle" ? "opacity-0" : "opacity-100", className)}
      style={{
        background:
          "radial-gradient(50% 45% at 50% 0%, hsl(var(--primary) / 0.45), transparent 75%), conic-gradient(from 160deg at 50% -10%, transparent, hsl(var(--primary) / 0.12) 12%, transparent 22%, hsl(var(--primary) / 0.1) 30%, transparent 40%), hsl(var(--background))",
      }}
    />
  )
}
