// scenes/dailyloop.js — 7 day-cards in a ring; 3 clips drop into each per day.
import { P, ease, lerp, seg, clamp01, textPlane, roundedCard, glowOrb, particleField } from '../engine/lib/scenelib.js';

const DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

export default {
  duration: 60,
  create({ THREE, scene, camera }) {
    scene.add(particleField(THREE, 700, { spread: 30, color: '#7777a0', size: 0.07, seed: 21, opacity: 0.55 }));

    const title = textPlane(THREE, 'THE DAILY LOOP', { size: 0.62, color: P.accent, weight: 800, letterSpacing: 3 });
    title.position.set(0, 3.1, 0);
    scene.add(title);

    const hub = glowOrb(THREE, 0.5, P.accent);
    hub.position.set(0, 0.3, 0);
    scene.add(hub);

    const ring = new THREE.Group();
    scene.add(ring);

    const cards = DAYS.map((day, k) => {
      const th = (k * Math.PI * 2) / 7 - Math.PI / 2;
      const g = new THREE.Group();
      g.position.set(Math.cos(th) * 4.4, 0.3, Math.sin(th) * 4.4);
      const card = roundedCard(THREE, 1.55, 1.95, 0.15, P.panelLight, { opacity: 0.95 });
      g.add(card);
      const glow = new THREE.Mesh(
        new THREE.RingGeometry(0.95, 1.12, 36),
        new THREE.MeshBasicMaterial({ color: P.accent, transparent: true, opacity: 0, side: THREE.DoubleSide })
      );
      glow.position.z = -0.05;
      g.add(glow);
      const lbl = textPlane(THREE, day, { size: 0.3, color: P.white, weight: 700 });
      lbl.position.set(0, 0.62, 0.05);
      g.add(lbl);
      const chips = [];
      for (let j = 0; j < 3; j++) {
        const chip = roundedCard(THREE, 0.36, 0.5, 0.06, P.accent);
        chip.position.set(-0.42 + j * 0.42, 1.7, 0.06);
        chip.visible = false;
        g.add(chip);
        chips.push(chip);
      }
      const pub = textPlane(THREE, 'PUBLIC ✓', { size: 0.2, color: P.green, weight: 700 });
      pub.position.set(0, -0.72, 0.06);
      pub.visible = false;
      g.add(pub);
      ring.add(g);
      return { group: g, glow, chips, pub };
    });

    // counter planes (one per possible total 0..21)
    const counter = [];
    for (let n = 0; n <= 21; n++) {
      const m = textPlane(THREE, 'CLIPS PUBLIC: ' + n, { size: 0.34, color: P.white, weight: 700 });
      m.position.set(-4.6, 2.6, 2.2);
      m.visible = n === 0;
      scene.add(m);
      counter.push(m);
    }

    const bottomMsg = textPlane(THREE, '3 clips a day · every day', { size: 0.46, color: P.white, weight: 600 });
    bottomMsg.position.set(0, -3.3, 1.5);
    scene.add(bottomMsg);

    camera.position.set(0, 3.4, 9.6);

    const DS = (k) => 0.04 + k * 0.125;
    const CHIP_DUR = 0.045;
    const pq = new THREE.Quaternion();

    return {
      frame(t) {
        title.material.opacity = seg(t, 0.02, 0.1);
        hub.scale.setScalar(1 + 0.1 * Math.sin(t * Math.PI * 5));
        ring.rotation.y = t * 0.22;

        ring.getWorldQuaternion(pq);
        const inv = pq.invert();
        let landed = 0;

        cards.forEach((c, k) => {
          c.group.quaternion.copy(inv).multiply(camera.quaternion); // billboard in ring space

          const ds = DS(k);
          const local = clamp01((t - ds) / 0.125);
          const active = t >= ds && t < ds + 0.125;
          const bump = active ? Math.sin(Math.PI * local) : 0;
          c.group.scale.setScalar(1 + 0.14 * bump);
          c.glow.material.opacity = 0.7 * bump;

          c.chips.forEach((chip, j) => {
            const a = ds + 0.015 + j * 0.03;
            const p = seg(t, a, a + CHIP_DUR);
            chip.visible = p > 0;
            chip.position.y = lerp(1.7, -0.3, ease.in(p));
            if (p >= 1) landed++;
          });

          const pubP = seg(t, ds + 0.115, ds + 0.15);
          c.pub.visible = pubP > 0;
          c.pub.scale.setScalar(Math.max(0.001, ease.outBack(pubP)));
          c.pub.material.opacity = pubP;
        });

        const n = Math.min(21, landed);
        counter.forEach((m, i) => { m.visible = i === n; });
        counter[n].quaternion.copy(camera.quaternion);

        bottomMsg.material.opacity = seg(t, 0.55, 0.68);

        camera.position.set(
          Math.sin(t * Math.PI) * 0.4,
          3.4 + 0.15 * Math.sin(t * Math.PI * 2),
          9.6 - 0.8 * ease.inOut(t)
        );
        camera.lookAt(0, 0.3, 0);
      },
    };
  },
};