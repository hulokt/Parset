import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const { lerp, smoothstep } = THREE.MathUtils;

function barrel(points, material) {
  const profile = points.map(([radius, depth]) => new THREE.Vector2(radius, depth));
  const mesh = new THREE.Mesh(new THREE.LatheGeometry(profile, 112), material);
  mesh.rotation.x = Math.PI / 2;
  return mesh;
}

function ridge(radius, z, size, material) {
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, size, 8, 112), material);
  mesh.position.z = z;
  return mesh;
}

function splines({ radius, count, depth, material, size, face }) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(...size), material, count);
  const marker = new THREE.Object3D();
  for (let i = 0; i < count; i += 1) {
    const angle = i * Math.PI * 2 / count;
    marker.position.set(radius * Math.cos(angle), radius * Math.sin(angle), depth);
    marker.rotation.z = angle;
    marker.scale.x = face && i % 5 === 0 ? 1.9 : 1;
    marker.updateMatrix();
    mesh.setMatrixAt(i, marker.matrix);
  }
  return mesh;
}

function makeInstrument() {
  const group = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color: 0x292826, metalness: .92, roughness: .38 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xc6bcb0, metalness: 1, roughness: .24 });
  const copper = new THREE.MeshStandardMaterial({ color: 0xda391e, metalness: .74, roughness: .31 });
  const teeth = new THREE.MeshStandardMaterial({ color: 0xb63319, metalness: .83, roughness: .34 });
  const lens = new THREE.MeshPhysicalMaterial({
    color: 0x49332b, metalness: .67, roughness: .12, clearcoat: 1, clearcoatRoughness: .08,
    transparent: true, opacity: .89, depthWrite: false, side: THREE.DoubleSide,
  });

  const front = new THREE.Group();
  front.add(barrel([
    [1.8, -.54], [2.07, -.54], [2.18, -.44], [2.18, -.18], [2.25, -.10], [2.25, .48],
    [2.18, .57], [1.94, .57], [1.86, .48], [1.8, -.54],
  ], dark));
  front.add(ridge(2.18, .55, .032, steel), ridge(2.23, .38, .012, steel), ridge(1.85, .49, .012, copper));
  front.add(barrel([[0, .49], [.5, .48], [1, .44], [1.4, .36], [1.65, .29], [1.86, .17]], lens));
  for (let i = 0; i < 12; i += 1) front.add(ridge(1.87 + i * .019, .47 + i * .006, .007, steel));

  const dial = new THREE.Group();
  dial.add(barrel([[1.6, -.42], [2, -.42], [2.09, -.31], [2.09, .35], [2, .45], [1.6, .45], [1.6, -.42]], copper));
  dial.add(splines({ radius: 2.09, depth: 0, count: 142, size: [.041, .042, .55], material: teeth }));
  dial.add(splines({ radius: 1.92, depth: .453, count: 100, size: [.075, .012, .008], material: steel, face: true }));
  dial.add(ridge(2.02, .426, .021, steel), ridge(1.62, .45, .012, steel));

  const wafer = new THREE.Group();
  wafer.add(ridge(1.67, 0, .045, steel));
  wafer.add(barrel([[0, .26], [.55, .24], [1.1, .16], [1.52, .06], [1.66, 0]], lens));

  const mount = new THREE.Group();
  mount.add(barrel([[1.33, -.34], [1.99, -.34], [2.10, -.23], [2.10, .20], [2.02, .28], [1.34, .28], [1.33, -.34]], dark));
  mount.add(ridge(2.04, .25, .037, steel), ridge(1.4, .28, .029, steel));
  const screw = new THREE.CylinderGeometry(.093, .093, .044, 16);
  screw.rotateX(Math.PI / 2);
  const screwHeads = new THREE.InstancedMesh(screw, steel, 6);
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < 6; i += 1) {
    const angle = i * Math.PI / 3;
    screwHeads.setMatrixAt(i, matrix.makeTranslation(1.8 * Math.cos(angle), 1.8 * Math.sin(angle), .3));
  }
  mount.add(screwHeads);

  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.017, .017, 12, 12), new THREE.MeshBasicMaterial({
    color: 0xff542d, transparent: true, opacity: 0, depthWrite: false,
  }));
  beam.rotation.x = Math.PI / 2;
  group.add(beam, mount, wafer, dial, front);
  return { group, front, dial, wafer, mount, beam };
}

function studioLight(color, amount, position) {
  const light = new THREE.DirectionalLight(color, amount);
  light.position.set(...position);
  return light;
}

export function mountInstrument(canvas, target) {
  const attributes = { alpha: true, antialias: true, powerPreference: "low-power" };
  const context = canvas.getContext("webgl2", attributes);
  if (!context) return null;
  const renderer = new THREE.WebGLRenderer({ canvas, context, ...attributes });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, .2, 90);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, .08);
  scene.environment = environment.texture;
  room.dispose();
  pmrem.dispose();

  const { group, front, dial, wafer, mount, beam } = makeInstrument();
  scene.add(group,
    studioLight(0xffeee1, 2.7, [-4, 7, 7]),
    studioLight(0xff5936, 2.5, [5, -3, -5]),
    studioLight(0xffffff, 2, [5, 4, -5])
  );

  let animationFrame = 0;
  let progress = 0;
  let visible = true;
  let width = 1;
  let height = 1;

  function render() {
    animationFrame = 0;
    const open = smoothstep(progress, .04, .55);
    const turn = smoothstep(progress, .47, 1);
    const distance = lerp(11.8, 13.6, open) + Math.max(0, 1.25 - camera.aspect) * 4.3;
    camera.position.set(lerp(5.7, 3.3, turn), lerp(3.0, 3.8, turn), distance);
    camera.lookAt(0, 0, 0);

    group.rotation.set(lerp(-.20, .12, turn), lerp(-.59, -1.12, open), lerp(-.22, -.47, turn));
    front.position.z = lerp(1.32, 2.68, open);
    front.rotation.z = progress * .38;
    dial.position.z = lerp(.33, .72, open);
    dial.rotation.z = progress * 1.55;
    wafer.position.z = lerp(-.38, -.97, open);
    mount.position.z = lerp(-1.16, -2.64, open);
    beam.material.opacity = .75 * smoothstep(progress, .22, .62);
    renderer.render(scene, camera);
  }

  function invalidate() {
    if (visible && !animationFrame) animationFrame = requestAnimationFrame(render);
  }

  const viewport = new ResizeObserver(([entry]) => {
    const bounds = entry.contentRect;
    width = Math.max(bounds.width, 1);
    height = Math.max(bounds.height, 1);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    invalidate();
  });
  viewport.observe(target);
  const activity = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    invalidate();
  });
  activity.observe(target);

  return {
    setProgress(value) {
      progress = value;
      invalidate();
    },
    dispose() {
      cancelAnimationFrame(animationFrame);
      viewport.disconnect();
      activity.disconnect();
      scene.traverse((object) => {
        object.geometry?.dispose();
        object.material?.dispose();
      });
      environment.dispose();
      renderer.dispose();
    },
  };
}

