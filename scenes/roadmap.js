// scenes/roadmap.js — three cards slide in: what ships next.
import { P, ease, lerp, seg, textPlane, roundedCard, glowOrb } from '../engine/lib/scenelib.js';

export default {
  duration: 45,
  create({ THREE, scene, camera }) {
    const title = textPlane(THREE, 'ROADMAP', { size: 0.9, color: P.accent, weight: 800, letterSpacing: 5 });
    title.position.set(0, 3.5, 0);
    scene.add(title);
    const closer = textPlane(THREE, 'you saw it here first', { size: 0.34, color: P.dim, weight: 500 });
    closer.position.set(0, -3.4, 0);
    scene.add(closer);

    const items = [
      { kicker: 'WEEKLY', color: P.gold, title: 'fine-tunes on Kaggle', sub: 'GPU quota refreshes sundays', x: -4.4, s: 0.08 },
      { kicker: 'ENGINE v2', color: P.cyan, title: 'narration + Forma 3D', sub: 'the workflow he designs next', x: 0, s: 0.28 },
      { kicker: 'MARCH', color: P.purple, title: 'nationals: agrobot head', sub: 'BML Munjal regional → nationals', x: 4.4, s: 0.48 },
    ].map((it) => {
      const g = new THREE.Group();
      const card = roundedCard(THREE, 4.0, 2.5, 0.2, P.panelLight, { opacity: 0.95 });
      g.add(card);
      const kick = textPlane(THREE, it.kicker, { size: 0.3, color: it.color, weight: 800, letterSpacing: 2 });
      kick.position.set(0, 0.78, 0.05);
      g.add(kick);
      const ttl = textPlane(THREE, it.title, { size: 0.4, color: P.white, weight: 700 });
      ttl.position.set(0, 0.12, 0.05);
      g.add(ttl);
      const sb = textPlane(THREE, it.sub, { size: 0.26, color: P.dim, weight: 500 });
      sb.position.set(0, -0.55, 0.05);
      g.add(sb);
      const ind = glowOrb(THREE, 0.15, it.color, { haloOpacity: 0.4 });
      ind.position.set(0, -1.0, 0.1);
      g.add(ind);
      g.position.set(11, 0.3, 0);
      g.scale.setScalar(0.001);
      scene.add(g);
      return { group: g, ...it };
    });

    camera.position.set(0, 0.5, 11.5);

    return {
      frame(t) {
        title.material.opacity = seg(t, 0.02, 0.1);
        title.scale.setScalar(Math.max(0.001, ease.outBack(seg(t, 0.02, 0.12))));
        closer.material.opacity = seg(t, 0.72, 0.85);

        items.forEach((it, k) => {
          const p = ease.outBack(seg(t, it.s, it.s + 0.16));
          it.group.scale.setScalar(Math.max(0.001, p));
          it.group.position.x = lerp(11, it.x, p);
          const landed = seg(t, it.s + 0.16, it.s + 0.3);
          it.group.position.y = 0.3 + 0.07 * Math.sin(t * 45 * 1.4 + k * 2.1) * landed;
        });

        camera.position.z = lerp(11.5, 10.0, ease.inOut(seg(t, 0, 0.85)));
        camera.position.y = 0.5;
        camera.lookAt(0, 0.4, 0);
      },
    };
  },
};