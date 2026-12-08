// scenes/why.js — "the plan": orbiting cadence badges around the brand core.
import { P, ease, lerp, seg, textPlane, textBlock, roundedCard, glowOrb } from '../engine/lib/scenelib.js';

export default {
  duration: 45,
  create({ THREE, scene, camera }) {
    // center: glowing brand core + label
    const core = glowOrb(THREE, 0.65, P.accent);
    scene.add(core);
    const coreLabel = textPlane(THREE, 'OXAGENTWORLD', { size: 0.5, color: P.white, weight: 700 });
    coreLabel.position.set(0, -1.6, 0);
    scene.add(coreLabel);

    const topTitle = textPlane(THREE, 'THE PLAN', { size: 0.8, color: P.accent, weight: 800, letterSpacing: 4 });
    topTitle.position.set(0, 3.6, 0);
    scene.add(topTitle);

    // orbiting cadence badges
    const labels = [
      '10 COMMITS / DAY',
      '3 CLIPS / DAY',
      '1 FINE-TUNE / WEEK',
      '2–3 TWEETS / DAY',
    ];
    const badges = labels.map((label) => {
      const g = new THREE.Group();
      const card = roundedCard(THREE, 3.1, 1.15, 0.18, P.panelLight, { opacity: 0.92 });
      g.add(card);
      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 12, 10),
        new THREE.MeshBasicMaterial({ color: P.accent })
      );
      dot.position.set(-1.28, 0, 0.05);
      g.add(dot);
      const txt = textPlane(THREE, label, { size: 0.34, color: P.white, weight: 700 });
      txt.position.set(0.15, 0, 0.05);
      g.add(txt);
      scene.add(g);
      return g;
    });

    // bottom message cards (crossfade)
    function msgCard(lines, color) {
      const g = new THREE.Group();
      const card = roundedCard(THREE, 7.6, 1.4, 0.2, P.panel, { opacity: 0.85 });
      g.add(card);
      const block = textBlock(THREE, lines, { size: 0.36, color, weight: 600, lineHeight: 1.5 });
      block.position.z = 0.05;
      g.add(block);
      g.position.set(0, -3.3, 1.5);
      scene.add(g);
      return { group: g, block };
    }
    const msg1 = msgCard(['everything runs on hardware i already own'], P.white);
    const msg2 = msgCard(['AI drafts it · Nilabh approves it'], P.accent);

    return {
      frame(t) {
        topTitle.material.opacity = seg(t, 0.02, 0.12);
        topTitle.scale.setScalar(Math.max(0.001, ease.outBack(seg(t, 0.02, 0.14))));

        core.scale.setScalar(1 + 0.08 * Math.sin(t * Math.PI * 6));
        coreLabel.material.opacity = seg(t, 0.1, 0.2);
        coreLabel.quaternion.copy(camera.quaternion);

        badges.forEach((b, k) => {
          const inP = ease.outBack(seg(t, 0.06 + k * 0.07, 0.18 + k * 0.07));
          b.scale.setScalar(Math.max(0.001, inP));
          const th = (k * Math.PI) / 2 + t * 0.5 + 0.4;
          b.position.set(Math.cos(th) * 4.6, Math.sin(th * 1.7) * 0.45, Math.sin(th) * 4.6);
          b.quaternion.copy(camera.quaternion); // billboard
        });

        // crossfading bottom messages
        const o1 = Math.min(seg(t, 0.42, 0.55), 1 - seg(t, 0.6, 0.68));
        const o2 = seg(t, 0.64, 0.76);
        msg1.group.visible = o1 > 0.01;
        msg1.block.userData.setOpacity(o1);
        msg2.group.visible = o2 > 0.01;
        msg2.block.userData.setOpacity(o2);

        // camera slow orbit
        const az = t * 0.4 - 0.2;
        const radius = lerp(9.6, 8.6, ease.inOut(t));
        camera.position.set(Math.sin(az) * radius, 1.3, Math.cos(az) * radius);
        camera.lookAt(0, 0, 0);
      },
    };
  },
};