import { useEffect, useRef } from "react";
import { Camera, Mesh, Plane, Program, Renderer, Transform, Vec2 } from "ogl";

const hexToRgb = (hex) => {
  const normalized = hex.replace("#", "");
  const bigint = parseInt(normalized, 16);
  const r = (bigint >> 16) & 255;
  const g = (bigint >> 8) & 255;
  const b = bigint & 255;
  return [r / 255, g / 255, b / 255];
};

export default function GradientBlinds({
  gradientColors = ["#FF9FFC", "#5227FF"],
  angle = 0,
  noise = 0.3,
  blindCount = 12,
  blindMinWidth = 50,
  spotlightRadius = 0.5,
  spotlightSoftness = 1,
  spotlightOpacity = 1,
  mouseDampening = 0.15,
  distortAmount = 0,
  shineDirection = "left",
  mixBlendMode = "lighten",
}) {
  const containerRef = useRef(null);
  const rafRef = useRef(null);
  const colorKey = gradientColors.join(",");

  useEffect(() => {
    if (!containerRef.current) return;

    const renderer = new Renderer({ dpr: Math.min(2, window.devicePixelRatio) });
    const gl = renderer.gl;
    const canvas = gl.canvas;
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.display = "block";
    canvas.style.position = "absolute";
    canvas.style.top = "0";
    canvas.style.left = "0";
    canvas.style.mixBlendMode = mixBlendMode;

    containerRef.current.appendChild(canvas);

    const camera = new Camera(gl);
    camera.position.z = 2;

    const scene = new Transform();
    const geometry = new Plane(gl, { width: 2, height: 2 });
    const mouse = new Vec2(0.5, 0.5);
    const mouseTarget = new Vec2(0.5, 0.5);

    const [colorA, colorB] = gradientColors.map(hexToRgb);

    const program = new Program(gl, {
      vertex: `
        attribute vec2 position;
        attribute vec2 uv;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position, 0.0, 1.0);
        }
      `,
      fragment: `
        precision highp float;
        varying vec2 vUv;
        uniform vec2 uResolution;
        uniform vec2 uMouse;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uAngle;
        uniform float uNoise;
        uniform float uBlindCount;
        uniform float uBlindMinWidth;
        uniform float uSpotlightRadius;
        uniform float uSpotlightSoftness;
        uniform float uSpotlightOpacity;
        uniform float uDistortAmount;
        uniform float uTime;
        uniform float uShineDirection;

        float rand(vec2 co) {
          return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
        }

        void main() {
          vec2 uv = vUv;
          float angle = radians(uAngle);
          vec2 dir = vec2(cos(angle), sin(angle));
          float gradientT = dot(uv - 0.5, dir) + 0.5;
          gradientT = clamp(gradientT, 0.0, 1.0);

          float stripeWidth = max(uBlindMinWidth / uResolution.x, 0.02);
          float stripeMask = step(fract(dot(uv, dir) * uBlindCount), stripeWidth * uBlindCount);

          vec3 baseColor = mix(uColorA, uColorB, gradientT);

          float n = rand(uv * (uResolution / 120.0) + uTime * 0.1);
          baseColor += (n - 0.5) * uNoise * 0.15;

          float dist = distance(uv, uMouse);
          float spotlight = smoothstep(uSpotlightRadius, uSpotlightRadius - uSpotlightSoftness * 0.25, dist);
          baseColor += spotlight * uSpotlightOpacity * 0.15;

          float shine = smoothstep(0.0, 0.4, uShineDirection > 0.5 ? uv.x : 1.0 - uv.x);
          baseColor += shine * 0.08;

          float distort = uDistortAmount * sin(uv.y * 12.0 + uTime) * 0.01;
          baseColor *= 0.85 + distort;

          vec3 color = mix(baseColor * 0.6, baseColor, stripeMask);
          gl_FragColor = vec4(color, 1.0);
        }
      `,
      uniforms: {
        uResolution: { value: new Vec2() },
        uMouse: { value: new Vec2(0.5, 0.5) },
        uColorA: { value: colorA },
        uColorB: { value: colorB },
        uAngle: { value: angle },
        uNoise: { value: noise },
        uBlindCount: { value: blindCount },
        uBlindMinWidth: { value: blindMinWidth },
        uSpotlightRadius: { value: spotlightRadius },
        uSpotlightSoftness: { value: spotlightSoftness },
        uSpotlightOpacity: { value: spotlightOpacity },
        uDistortAmount: { value: distortAmount },
        uTime: { value: 0 },
        uShineDirection: { value: shineDirection === "left" ? 1 : 0 },
      },
    });

    const mesh = new Mesh(gl, { geometry, program });
    mesh.setParent(scene);

    const resize = () => {
      const { width, height } = containerRef.current.getBoundingClientRect();
      renderer.setSize(width, height);
      program.uniforms.uResolution.value.set(width, height);
    };

    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(containerRef.current);

    const handlePointer = (event) => {
      const rect = containerRef.current.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width;
      const y = 1 - (event.clientY - rect.top) / rect.height;
      mouseTarget.set(x, y);
    };

    window.addEventListener("pointermove", handlePointer);

    const update = (time) => {
      program.uniforms.uTime.value = time * 0.001;
      mouse.lerp(mouseTarget, mouseDampening);
      program.uniforms.uMouse.value.copy(mouse);
      renderer.render({ scene, camera });
      rafRef.current = requestAnimationFrame(update);
    };

    rafRef.current = requestAnimationFrame(update);

    return () => {
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener("pointermove", handlePointer);
      resizeObserver.disconnect();
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
    };
  }, [
    angle,
    blindCount,
    blindMinWidth,
    distortAmount,
    colorKey,
    mixBlendMode,
    mouseDampening,
    noise,
    shineDirection,
    spotlightOpacity,
    spotlightRadius,
    spotlightSoftness,
  ]);

  return <div ref={containerRef} className="absolute inset-0" />;
}
