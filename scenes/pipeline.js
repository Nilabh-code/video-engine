// scenes/pipeline.js — the money scene: the engine itself, station by station.
import { P, ease, lerp, seg, textPlane, roundedCard, glowOrb } from '../engine/lib/scenelib.js';

export default {
  duration: 75,
  create({ THREE, scene, camera }) {
    const XS = [-8, -4, 0, 4, 8];
    const NAMES = ['SPEC (JSON)', 'THREE.JS SCENES', 'CDP FRAMES', 'FFMPEG', 'MP4'];

    // conveyor
    const belt = new THREE.Mesh(
      new THREE.BoxGeometry(17.6, 0.06, 0.06),
      new THREE.MeshBasicMaterial({ color: '#33334a' })
    );
    belt.position.set(0, -1.5, 0);
    scene.add(belt);

    // stations
    const stations = XS.map((x, k) => {
      const g = new THREE.Group();
      g.position.set(x, 0.6, 0);
      const card = roundedCard(THREE, 3.6, 2.4, 0.2, P.panel, { opacity: 0.92 });
      g.add(card);
      // number chip
      const chip = roundedCard(THREE, 0.55, 0.55, 0.14, P.accent);
      chip.position.set(0, 1.55, 0.05);
      g.add(chip);
      const num = textPlane(THREE, String(k + 1), { size: 0.34, color: '#1a1a1a', weight: 800 });
      num.position.set(0, 1.55, 0.1);
      g.add(num);
      // label under card
      const label = textPlane(THREE, NAMES[k], { size: 0.32, color: P.white, weight: 700 });
      label.position.set(x, -1.05, 0);
      scene.add(label);
      // arrival ring
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.5, 0.62, 40),
        new THREE.MeshBasicMaterial({ color: P.accent, transparent: true, opacity: 0, side: THREE.DoubleSide })
      );
      ring.position.set(x, 0.6, 0.2);
      scene.add(ring);
      scene.add(g);
      return { group: g, ring, label };
    });

    // traveling orb
    const orb = glowOrb(THREE, 0.4, P.cyan);
    orb.scale.setScalar(0.001);
    scene.add(orb);
    const cyan = new THREE.Color(P.cyan);
    const accent = new THREE.Color(P.accent);

    // titles
    const title = textPlane(THREE, 'THE ENGINE', { size: 1.0, color: P.accent, weight: 800, letterSpacing: 5 });
    title.position.set(0, 4.9, 0);
    scene.add(title);
    const subtitle = textPlane(THREE, 'spec → scenes → frames → ffmpeg → publish', { size: 0.36, color: P.dim, weight: 500 });
    subtitle.position.set(0, 4.0, 0);
    scene.add(subtitle);

    // bottom captions (sequential)
    const captions = [
      'every frame is code in a git repo',
      'reproducible on any machine',
      'no blender · no after effects · just three.js',
    ].map((c, i) => {
      const m = textPlane(THREE, c, { size: 0.4, color: P.white, weight: 600 });
      m.position.set(0, -3.4, 0);
      scene.add(m);
      return { mesh: m, win: [0.2 + i * 0.2, 0.38 + i * 0.2] };
    });

    // publish cards (upper right)
    function pubCard(platform, platformColor, handleText, x) {
      const g = new THREE.Group();
      const card = roundedCard(THREE, 2.95, 1.5, 0.18, P.panelLight, { opacity: 0.95 });
      g.add(card);
      const plat = textPlane(THREE, platform, { size: 0.3, color: platformColor, weight: 800 });
      plat.position.set(0, 0.34, 0.05);
      g.add(plat);
      const hd = textPlane(THREE, handleText, { size: 0.34, color: P.white, weight: 700 });
      hd.position.set(0, -0.22, 0.05);
      g.add(hd);
      g.position.set(x, 3.7, 0);
      g.scale.setScalar(0.001);
      scene.add(g);
      return g;
    }
    const ytCard = pubCard('YOUTUBE', '#ff5252', '@OxAgentworld', 6.3);
    const xCard = pubCard('X', P.white, '@OxAgentworld', 9.5);

    // orb path (pure function of t)
    const arrivals = [0.08, 0.195, 0.31, 0.425, 0.54];
    const TRAVEL = 0.075;
    function orbPos(t) {
      if (t <= arrivals[0]) return [XS[0], 0.6];
      for (let k = 0; k < 4; k++) {
        const b = arrivals[k + 1];
        const ts = b - TRAVEL;
        if (t < ts) return [XS[k], 0.6];
        if (t < b) {
          const p = ease.inOut((t - ts) / (b - ts));
          return [lerp(XS[k], XS[k + 1], p), 0.6 + Math.sin(Math.PI * p) * 0.9];
        }
      }
      if (t < 0.62) return [XS[4], 0.6];
      const p = ease.inOut(seg(t, 0.62, 0.72));
      return [lerp(XS[4], 7.9, p), lerp(0.6, 3.7, p) + Math.sin(Math.PI * p) * 0.6];
    }

    return {
      frame(t) {
        title.material.opacity = seg(t, 0.01, 0.08);
        title.scale.setScalar(Math.max(0.001, ease.outBack(seg(t, 0.01, 0.1))));
        subtitle.material.opacity = seg(t, 0.06, 0.16);

        const [ox, oy] = orbPos(t);
        orb.position.set(ox, oy, 0);
        orb.scale.setScalar(Math.max(0.001, ease.outBack(seg(t, 0.02, 0.08))));
        // color morphs cyan -> accent along the way
        orb.children[0].material.color.lerpColors(cyan, accent, clampT(t / 0.6));
        function clampT(v) { return Math.min(1, Math.max(0, v)); }

        // station flashes on arrival
        stations.forEach((s, k) => {
          const a = arrivals[k];
          const d = Math.abs(t - a);
          const pulse = d < 0.05 ? 1 - d / 0.05 : 0;
          s.group.scale.setScalar(1 + 0.1 * pulse);
          // ring expand
          const rp = seg(t, a, a + 0.06);
          if (rp > 0 && rp < 1) {
            s.ring.scale.setScalar(1 + 3.5 * rp);
            s.ring.material.opacity = 0.8 * (1 - rp);
          } else {
            s.ring.material.opacity = 0;
          }
          s.label.material.opacity = 0.55 + 0.45 * pulse;
        });

        // captions
        for (const c of captions) {
          const [a, b] = c.win;
          c.mesh.material.opacity = Math.min(seg(t, a, a + 0.05), 1 - seg(t, b - 0.05, b));
        }

        // publish cards
        const y1 = ease.outBack(seg(t, 0.66, 0.78));
        const y2 = ease.outBack(seg(t, 0.72, 0.84));
        ytCard.scale.setScalar(Math.max(0.001, y1));
        xCard.scale.setScalar(Math.max(0.001, y2));

        // camera: static front, pans with the orb
        camera.position.set(ox * 0.3, lerp(1.2, 2.4, seg(t, 0.75, 0.95)), 15);
        camera.lookAt(ox * 0.3, lerp(0.8, 1.6, seg(t, 0.75, 0.95)), 0);
      },
    };
  },
};