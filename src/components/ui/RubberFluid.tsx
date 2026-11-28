import React, { useEffect, useRef, useState } from 'react';

export interface RubberFluidProps {
  colors?: [string, string] | string[];
  scale?: number;
  foldDepth?: number;
  gloss?: number;
  sheen?: number;
  roughness?: number;
  lightAngle?: number;
  contrast?: number;
  iterations?: number;
  rotationRate?: number;
  warpPower?: number;
  seedFactor?: number;
  speed?: number;
  waveStrength?: number;
  opacity?: number;
  className?: string;
}

function hexToRgbNorm(hex: string, fallback: [number, number, number]): [number, number, number] {
  const clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [r / 255, g / 255, b / 255];
    }
  } else if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [r / 255, g / 255, b / 255];
    }
  }
  return fallback;
}

const VERTEX_SHADER_SOURCE = `
attribute vec2 a_position;
varying vec2 v_uv;
void main() {
  v_uv = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER_SOURCE = `
precision highp float;

varying vec2 v_uv;

uniform vec2 u_resolution;
uniform float u_time;
uniform vec3 u_colorA;
uniform vec3 u_colorB;
uniform float u_scale;
uniform float u_foldDepth;
uniform float u_gloss;
uniform float u_sheen;
uniform float u_roughness;
uniform float u_lightAngle;
uniform float u_contrast;
uniform int u_iterations;
uniform float u_rotationRate;
uniform float u_warpPower;
uniform float u_seedFactor;
uniform float u_speed;
uniform float u_waveStrength;
uniform float u_opacity;

mat2 rot2d(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}

// Evaluates sculpted glossy rubber-fold height (x) and color flow field (y) in world space
vec2 rubberField(vec2 p, float t) {
  float phase = t * u_speed * 0.16;
  float seed = u_seedFactor * 6.2831853;
  float rotStep = 0.24 + u_rotationRate * 0.135;
  float waveFreq = 0.95 + u_waveStrength * 0.26;

  vec2 q = p;
  float heightSum = 0.0;
  float heightNorm = 0.0;
  float colorSum = 0.0;
  float amp = 1.0;

  for (int i = 0; i < 12; i++) {
    if (i >= u_iterations) break;
    float fi = float(i) + 1.0;

    // Gentle iterative rotation + organic fluid domain warp
    float iterAngle = rotStep + 0.08 * sin(phase * 0.35 + fi * 0.73 + seed * 0.2);
    q = rot2d(iterAngle) * q;

    float localFreq = waveFreq * (0.85 + 0.18 * fi);
    float wx = sin(q.y * localFreq + phase * (0.62 + fi * 0.05) + seed * (0.37 * fi));
    float wy = cos(q.x * localFreq - phase * (0.54 + fi * 0.04) + seed * (0.53 * fi));

    float warpAmt = (0.24 * u_warpPower) / (1.0 + (fi - 1.0) * 0.42);
    q += vec2(wx, wy) * warpAmt;

    // Plump inflated rubber billows separated by taut pinched valleys
    float s = sin(q.x * 1.45 + cos(q.y * 1.15 - phase * 0.28) * 0.65 + phase * 0.22);
    float pillow = sqrt(s * s + 0.055);
    float normPillow = clamp((pillow - 0.234) / 0.79, 0.0, 1.0);

    heightSum += normPillow * amp;
    heightNorm += amp;

    // Secondary fluid color wave drifting across folds
    float cWave = 0.5 + 0.5 * sin(q.x * 0.9 - q.y * 1.05 + phase * 0.4 + fi * 0.8);
    colorSum += cWave * amp;

    // Scale gently per octave so large rubber drapes dominate over fine ripples
    q *= 1.07;
    amp *= 0.56;
  }

  float h = heightSum / max(heightNorm, 0.0001);
  float c = colorSum / max(heightNorm, 0.0001);
  return vec2(h, c);
}

void main() {
  vec2 aspect = vec2(u_resolution.x / max(u_resolution.y, 1.0), 1.0);
  vec2 p = (v_uv - 0.5) * aspect * u_scale;

  // Fast 3-tap world-space gradient for crisp 3D glossy rubber normals
  float eps = 0.01;
  vec2 center = rubberField(p, u_time);
  float hR = rubberField(p + vec2(eps, 0.0), u_time).x;
  float hU = rubberField(p + vec2(0.0, eps), u_time).x;

  vec2 grad = vec2(hR - center.x, hU - center.x) / eps;
  float depth = 0.55 + u_foldDepth * 2.45;
  vec3 N = normalize(vec3(-grad.x * depth, -grad.y * depth, 1.0));

  // Studio key light from lightAngle + opposing rim light
  float rad = radians(u_lightAngle);
  vec3 L1 = normalize(vec3(cos(rad) * 0.88, sin(rad) * 0.88, 0.68));
  vec3 L2 = normalize(vec3(-cos(rad) * 0.72, -sin(rad) * 0.72, 0.48));
  vec3 V = vec3(0.0, 0.0, 1.0);
  vec3 H1 = normalize(L1 + V);
  vec3 H2 = normalize(L2 + V);

  float ndl1 = max(dot(N, L1), 0.0);
  float wrapDiff = clamp((dot(N, L1) + 0.36) / 1.36, 0.0, 1.0);
  float ndl2 = max(dot(N, L2), 0.0);

  // High-contrast deep wine-valley shading driven by u_contrast
  float contrastFactor = clamp(u_contrast * 0.16, 0.25, 2.2);
  float shapedHeight = pow(clamp(center.x, 0.0, 1.0), 0.82 + contrastFactor * 0.82);
  float valleyAO = mix(0.08, 1.0, smoothstep(0.06, 0.82, shapedHeight));

  // Rich dark red wine pigment blending between deep cabernet (colorA) and ruby wine (colorB)
  float colorMix = clamp(
    smoothstep(0.32, 0.88, center.y * 0.52 + shapedHeight * 0.46 + ndl1 * 0.22),
    0.0,
    1.0
  );
  vec3 deepCrease = u_colorA * 0.14;
  vec3 albedo = mix(u_colorA, u_colorB, colorMix);
  albedo = mix(deepCrease, albedo, valleyAO);

  // Deep velvety dark-wine diffuse illumination (no washed-out pastel midtones)
  vec3 lit = albedo * (0.16 + 0.78 * pow(wrapDiff, 1.18 + contrastFactor * 0.25) + 0.18 * ndl2);

  // Crisp glossy liquid-wine specular ribbons controlled by roughness & gloss
  float rough = clamp(u_roughness, 0.04, 1.0);
  float tightExp = mix(155.0, 18.0, rough);
  float broadExp = mix(34.0, 7.0, rough);

  float ndh1 = max(dot(N, H1), 0.0);
  float ndh2 = max(dot(N, H2), 0.0);

  float specTight = pow(ndh1, tightExp) * u_gloss * 0.92;
  float specBroad = pow(ndh1, broadExp) * u_gloss * 0.28;
  float specRim = pow(ndh2, tightExp * 0.5) * u_gloss * 0.30;

  // Deep ruby-tinted Fresnel sheen along curved fold rims (stays rich red wine, never salmon)
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  vec3 sheenColor = mix(u_colorB, vec3(0.95, 0.12, 0.22), 0.45);
  vec3 broadTint = mix(u_colorB, vec3(0.92, 0.14, 0.24), 0.55);
  vec3 specColor = mix(u_colorB, vec3(1.0, 0.82, 0.86), 0.46);

  vec3 finalColor =
    lit +
    specColor * (specTight + specRim) * (0.28 + 0.72 * valleyAO) +
    broadTint * specBroad * (0.25 + 0.75 * valleyAO) +
    sheenColor * fresnel * u_sheen * (0.45 + 0.55 * ndl1 + 0.25 * ndl2);

  // Subtle wine-depth gamma & filmic highlight rolloff for glossy dark burgundy richness
  finalColor = pow(max(finalColor, 0.0), vec3(1.08, 1.24, 1.22));
  float sCurve = clamp(u_contrast * 0.04, 0.0, 0.34);
  finalColor = mix(finalColor, smoothstep(0.0, 1.0, finalColor), sCurve);
  finalColor = finalColor / (1.0 + finalColor * 0.16);
  finalColor = clamp(finalColor, 0.0, 1.0);

  gl_FragColor = vec4(finalColor, clamp(u_opacity, 0.0, 1.0));
}
`;

export const RubberFluid: React.FC<RubberFluidProps> = ({
  colors = ['#B3122E', '#ff5d55'],
  scale = 1.74,
  foldDepth = 0.6,
  gloss = 0.79,
  sheen = 0.4,
  roughness = 0.14,
  lightAngle = 199,
  contrast = 6,
  iterations = 9,
  rotationRate = 3.34,
  warpPower = 1.63,
  seedFactor = 0.79,
  speed = 2.31,
  waveStrength = 3,
  opacity = 0.92,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [fallbackActive, setFallbackActive] = useState(false);

  const colorA = colors[0] || '#B3122E';
  const colorB = colors[1] || colors[0] || '#ff5d55';

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    let gl: WebGLRenderingContext | null = null;
    try {
      gl =
        (canvas.getContext('webgl', {
          alpha: true,
          antialias: false,
          depth: false,
          stencil: false,
          preserveDrawingBuffer: false,
          powerPreference: 'default',
        }) as WebGLRenderingContext | null) ||
        (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null);
    } catch {
      gl = null;
    }

    if (!gl) {
      setFallbackActive(true);
      return;
    }

    const compileShader = (type: number, source: string): WebGLShader | null => {
      if (!gl) return null;
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    };

    const vs = compileShader(gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE);
    const fs = compileShader(gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SOURCE);
    if (!vs || !fs) {
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      setFallbackActive(true);
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      setFallbackActive(true);
      return;
    }

    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      setFallbackActive(true);
      return;
    }

    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const posLoc = gl.getAttribLocation(program, 'a_position');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const uResolution = gl.getUniformLocation(program, 'u_resolution');
    const uTime = gl.getUniformLocation(program, 'u_time');
    const uColorA = gl.getUniformLocation(program, 'u_colorA');
    const uColorB = gl.getUniformLocation(program, 'u_colorB');
    const uScale = gl.getUniformLocation(program, 'u_scale');
    const uFoldDepth = gl.getUniformLocation(program, 'u_foldDepth');
    const uGloss = gl.getUniformLocation(program, 'u_gloss');
    const uSheen = gl.getUniformLocation(program, 'u_sheen');
    const uRoughness = gl.getUniformLocation(program, 'u_roughness');
    const uLightAngle = gl.getUniformLocation(program, 'u_lightAngle');
    const uContrast = gl.getUniformLocation(program, 'u_contrast');
    const uIterations = gl.getUniformLocation(program, 'u_iterations');
    const uRotationRate = gl.getUniformLocation(program, 'u_rotationRate');
    const uWarpPower = gl.getUniformLocation(program, 'u_warpPower');
    const uSeedFactor = gl.getUniformLocation(program, 'u_seedFactor');
    const uSpeed = gl.getUniformLocation(program, 'u_speed');
    const uWaveStrength = gl.getUniformLocation(program, 'u_waveStrength');
    const uOpacity = gl.getUniformLocation(program, 'u_opacity');

    const rgbA = hexToRgbNorm(colorA, [0.702, 0.071, 0.18]);
    const rgbB = hexToRgbNorm(colorB, [1.0, 0.365, 0.333]);

    gl.uniform3f(uColorA, rgbA[0], rgbA[1], rgbA[2]);
    gl.uniform3f(uColorB, rgbB[0], rgbB[1], rgbB[2]);
    gl.uniform1f(uScale, scale);
    gl.uniform1f(uFoldDepth, foldDepth);
    gl.uniform1f(uGloss, gloss);
    gl.uniform1f(uSheen, sheen);
    gl.uniform1f(uRoughness, roughness);
    gl.uniform1f(uLightAngle, lightAngle);
    gl.uniform1f(uContrast, contrast);
    gl.uniform1i(uIterations, Math.max(1, Math.min(12, Math.round(iterations))));
    gl.uniform1f(uRotationRate, rotationRate);
    gl.uniform1f(uWarpPower, warpPower);
    gl.uniform1f(uSeedFactor, seedFactor);
    gl.uniform1f(uSpeed, speed);
    gl.uniform1f(uWaveStrength, waveStrength);
    gl.uniform1f(uOpacity, opacity);

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let width = 1;
    let height = 1;
    const resize = () => {
      if (!gl || !container || !canvas) return;
      const rect = container.getBoundingClientRect();
      // Smooth fluid shader looks crisp at <= 0.85-1.0 scale while staying fluid at 60fps on all GPUs
      const renderScale = rect.width > 1024 ? 0.75 : Math.min(window.devicePixelRatio || 1, 1.0);
      width = Math.max(1, Math.floor(rect.width * renderScale));
      height = Math.max(1, Math.floor(rect.height * renderScale));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
      gl.uniform2f(uResolution, width, height);
    };

    resize();

    let isVisible = true;
    let rafId = 0;
    const startTime = performance.now();

    const drawFrame = (now: number) => {
      if (!gl) return;
      const elapsedSec = prefersReducedMotion ? 2.4 : (now - startTime) * 0.001;
      gl.uniform1f(uTime, elapsedSec);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    const tick = (now: number) => {
      if (!isVisible) {
        rafId = 0;
        return;
      }
      drawFrame(now);
      if (!prefersReducedMotion) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const startLoop = () => {
      if (prefersReducedMotion) {
        drawFrame(performance.now());
      } else if (!rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            resize();
            drawFrame(performance.now());
          })
        : null;
    resizeObserver?.observe(container);

    const intersectionObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries[0];
              isVisible = Boolean(entry?.isIntersecting);
              if (isVisible) {
                startLoop();
              } else if (rafId) {
                window.cancelAnimationFrame(rafId);
                rafId = 0;
              }
            },
            { threshold: 0.01 }
          )
        : null;
    intersectionObserver?.observe(container);

    startLoop();

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      try {
        gl?.deleteBuffer(buffer);
        gl?.deleteProgram(program);
        gl?.deleteShader(vs);
        gl?.deleteShader(fs);
      } catch {
        // ignore cleanup errors on lost contexts
      }
    };
  }, [
    colorA,
    colorB,
    scale,
    foldDepth,
    gloss,
    sheen,
    roughness,
    lightAngle,
    contrast,
    iterations,
    rotationRate,
    warpPower,
    seedFactor,
    speed,
    waveStrength,
    opacity,
  ]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
    >
      {fallbackActive ? (
        <div
          className="h-full w-full"
          style={{
            opacity,
            background: `radial-gradient(110% 90% at 22% 20%, ${colorB} 0%, ${colorA} 52%, #4A0714 100%)`,
          }}
        />
      ) : (
        <canvas ref={canvasRef} className="block h-full w-full" />
      )}
    </div>
  );
};
