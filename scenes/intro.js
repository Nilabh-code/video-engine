// scenes/intro.js — starfield + assembling icosahedron + title slam.
import { P, ease, lerp, seg, rng, textPlane, textBlock, particleField } from '../engine/lib/scenelib.js';

export default {
  duration: 30,
  create({ THREE, scene, camera }) {
    const stars = particleField(THREE, 1800, { spread: 42, color: '#8888aa', size: 0.09, seed: 11, opacity: 0.8 });
    scene.add(stars);

    // --- icosahedron: points assemble from scatter, wireframe fades in ---
    const geo = new THREE.IcosahedronGeometry(2.4, 1);
    const pos = geo.attributes.position;
    const n = pos.count;
    const target = Float32Array.from(pos.array);
    const r = rng(42);
    const scatter = new Float32Array(n * 3);
    const delay = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const k = 2.5 + r() * 4.5;
      scatter[i * 3] = target[i * 3] * k + (r() - 0.5) * 4;
      scatter[i * 3 + 1] = target[i * 3 + 1] * k + (r() - 0.5) * 4;
      scatter[i * 3 + 2] = target[i * 3 + 2] * k + (r() - 0.5) * 4;
      delay[i] = r() * 0.22;
    }
    const points = new THREE.Points(geo, new THREE.PointsMaterial({
      color: P.cyan, size: 0.09, transparent: true, opacity: 0.9, depthWrite: false,
    }));
    const ico = new THREE.Group();
    ico.add(points);
    const wire = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(2.4, 1)),
      new THREE.LineBasicMaterial({ color: P.cyan, transparent: true, opacity: 0 })
    );
    ico.add(wire);
    scene.add(ico);

    // --- text ---
    const title = textPlane(THREE, 'OXAGENTWORLD', { size: 1.45, color: P.accent, weight: 800, letterSpacing: 6 });
    title.position.set(0, 0.35, 4.6);
    scene.add(title);

    const sub = textBlock(THREE, ['day one of the build', 'code-only video engine · daily clips'], {
      size: 0.4, color: P.white, weight: 500, lineHeight: 1.6,
    });
    sub.position.set(0, -0.9, 4.6);
    scene.add(sub);

    const handle = textPlane(THREE, '@OxAgentworld · dec 2026', { size: 0.26, color: P.dim, weight: 500 });
    handle.position.set(0, -3.1, 4.6);
    scene.add(handle);

    camera.position.set(0, 0.5, 11.5);

    return {
      frame(t) {
        stars.rotation.y = t * 0.06;

        // assemble points
        for (let i = 0; i < n; i++) {
          const a = 0.05 + delay[i] * 0.2;
          const p = ease.outCubic(seg(t, a, a + 0.32));
          pos.array[i * 3] = lerp(scatter[i * 3], target[i * 3], p);
          pos.array[i * 3 + 1] = lerp(scatter[i * 3 + 1], target[i * 3 + 1], p);
          pos.array[i * 3 + 2] = lerp(scatter[i * 3 + 2], target[i * 3 + 2], p);
        }
        pos.needsUpdate = true;
        points.material.opacity = 0.9 * (1 - seg(t, 0.55, 0.7));
        wire.material.opacity = 0.85 * seg(t, 0.45, 0.62);
        ico.rotation.y = t * 1.1;
        ico.rotation.x = 0.25 * Math.sin(t * 0.9);

        // title slam
        const pop = ease.outBack(seg(t, 0.5, 0.64));
        title.scale.setScalar(Math.max(0.001, pop));
        title.material.opacity = seg(t, 0.5, 0.58);
        sub.userData.setOpacity(seg(t, 0.62, 0.74));
        handle.material.opacity = seg(t, 0.76, 0.86);

        // camera dolly
        camera.position.set(Math.sin(t * Math.PI) * 0.5, 0.5, lerp(11.5, 8.4, ease.inOut(t)));
        camera.lookAt(0, 0.3, 0);
      },
    };
  },
};