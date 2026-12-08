// scenes/test.js — smoke scene: rotating cube + text + particles.
import { P, ease, seg, textPlane, roundedCard, lightRig, particleField, glowOrb } from '../engine/lib/scenelib.js';

export default {
  duration: 4,
  create({ THREE, scene, camera }) {
    lightRig(THREE, scene);
    scene.add(particleField(THREE, 400, { spread: 14, color: P.cyan, size: 0.05, seed: 3 }));

    const cube = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 1.6, 1.6),
      new THREE.MeshStandardMaterial({ color: P.accent, roughness: 0.35, metalness: 0.25 })
    );
    scene.add(cube);

    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(cube.geometry),
      new THREE.LineBasicMaterial({ color: P.white, transparent: true, opacity: 0.7 })
    );
    cube.add(edges);

    const title = textPlane(THREE, 'ENGINE OK', { size: 0.9, color: P.white, weight: 800 });
    title.position.set(0, 2.1, 0);
    scene.add(title);

    const sub = textPlane(THREE, 'three.js -> cdp -> ffmpeg', { size: 0.34, color: P.dim, weight: 500 });
    sub.position.set(0, -2.1, 0);
    scene.add(sub);

    const orb = glowOrb(THREE, 0.3, P.cyan);
    orb.position.set(2.6, 0, 0);
    scene.add(orb);

    camera.position.set(0, 0.6, 7);
    camera.lookAt(0, 0, 0);

    return {
      frame(t) {
        cube.rotation.y = t * Math.PI * 2;
        cube.rotation.x = Math.sin(t * Math.PI * 2) * 0.35;
        const pop = ease.outBack(seg(t, 0.05, 0.3));
        title.scale.setScalar(Math.max(0.001, pop));
        title.material.opacity = seg(t, 0.05, 0.2);
        sub.material.opacity = seg(t, 0.3, 0.5);
        orb.position.x = Math.cos(t * Math.PI * 2) * 2.6;
        orb.position.z = Math.sin(t * Math.PI * 2) * 2.6;
        camera.position.x = Math.sin(t * Math.PI) * 0.6;
        camera.lookAt(0, 0, 0);
      },
    };
  },
};