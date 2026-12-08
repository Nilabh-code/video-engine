// scenes/outro.js — handle cards flip in; brand icosahedron reassembles.
import { P, ease, lerp, seg, textPlane, roundedCard, particleField } from '../engine/lib/scenelib.js';

export default {
  duration: 30,
  create({ THREE, scene, camera }) {
    scene.add(particleField(THREE, 900, { spread: 34, color: '#8888aa', size: 0.08, seed: 5, opacity: 0.6 }));

    const title = textPlane(THREE, 'FOLLOW THE BUILD', { size: 1.0, color: P.accent, weight: 800, letterSpacing: 4 });
    title.position.set(0, 3.4, 0);
    scene.add(title);

    const cards = [
      { platform: 'X', color: P.white, handle: '@OxAgentworld', x: -5.25, s: 0.14 },
      { platform: 'YOUTUBE', color: '#ff5252', handle: '@OxAgentworld', x: -1.75, s: 0.26 },
      { platform: 'HUGGING FACE', color: P.gold, handle: 'Agent World', x: 1.75, s: 0.38 },
      { platform: 'GITHUB', color: P.white, handle: 'Nilabh-code', x: 5.25, s: 0.5 },
    ].map((c) => {
      const g = new THREE.Group();
      const card = roundedCard(THREE, 3.1, 1.8, 0.2, P.panelLight, { opacity: 0.95 });
      g.add(card);
      const plat = textPlane(THREE, c.platform, { size: 0.32, color: c.color, weight: 800, letterSpacing: 2 });
      plat.position.set(0, 0.42, 0.05);
      g.add(plat);
      const hd = textPlane(THREE, c.handle, { size: 0.38, color: P.white, weight: 700 });
      hd.position.set(0, -0.25, 0.05);
      g.add(hd);
      g.position.set(c.x, 0.5, 0);
      g.rotation.y = Math.PI / 2;
      scene.add(g);
      return { group: g, ...c };
    });

    const wire = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.75, 1)),
      new THREE.LineBasicMaterial({ color: P.cyan, transparent: true, opacity: 0 })
    );
    wire.position.set(0, -2.3, 0);
    scene.add(wire);
    const foot = textPlane(THREE, 'oxagentworld · dec 2026', { size: 0.28, color: P.dim, weight: 500 });
    foot.position.set(0, -3.5, 0);
    scene.add(foot);

    camera.position.set(0, 0.6, 8.6);

    return {
      frame(t) {
        title.material.opacity = seg(t, 0.03, 0.12);
        title.scale.setScalar(Math.max(0.001, ease.outBack(seg(t, 0.03, 0.16))));

        cards.forEach((c) => {
          const p = ease.outBack(seg(t, c.s, c.s + 0.14));
          c.group.rotation.y = lerp(Math.PI / 2, 0, p);
        });

        wire.material.opacity = 0.8 * seg(t, 0.55, 0.7);
        wire.rotation.y = t * 1.2;
        wire.rotation.x = 0.3;
        foot.material.opacity = seg(t, 0.66, 0.8);

        camera.position.z = lerp(8.6, 9.8, ease.inOut(seg(t, 0.8, 1)));
        camera.lookAt(0, 0.3, 0);
      },
    };
  },
};