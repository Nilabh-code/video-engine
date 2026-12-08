// scenes/agrobot.js — Nilabh's animatronic head, built from primitives.
import { P, ease, lerp, seg, textPlane, glowOrb, lightRig } from '../engine/lib/scenelib.js';

export default {
  duration: 75,
  create({ THREE, scene, camera }) {
    lightRig(THREE, scene, { ambient: 0.5, key: 1.3, fill: 0.5, keyPos: [4, 6, 5], fillPos: [-5, -2, 4] });
    const warm = new THREE.PointLight(0xff7a18, 0.7, 14);
    warm.position.set(2.5, 2.2, 3.5);
    scene.add(warm);

    const head = new THREE.Group();
    scene.add(head);

    const shell = new THREE.MeshStandardMaterial({ color: '#2b2b3d', roughness: 0.5, metalness: 0.35 });
    const dark = new THREE.MeshStandardMaterial({ color: '#15151f', roughness: 0.6, metalness: 0.2 });

    // skull + face plate
    const skull = new THREE.Mesh(new THREE.BoxGeometry(2.7, 2.1, 2.3), shell);
    skull.position.y = 1.15;
    head.add(skull);
    const face = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.5, 0.14), dark);
    face.position.set(0, 1.2, 1.16);
    head.add(face);

    // eyes
    const eyeL = glowOrb(THREE, 0.22, P.cyan, { haloScale: 3.2, haloOpacity: 0.35 });
    eyeL.position.set(-0.55, 1.4, 1.28);
    head.add(eyeL);
    const eyeR = glowOrb(THREE, 0.22, P.cyan, { haloScale: 3.2, haloOpacity: 0.35 });
    eyeR.position.set(0.55, 1.4, 1.28);
    head.add(eyeR);

    // jaw: pivot at the hinge, spring-return MG995 at ch15
    const jawPivot = new THREE.Group();
    jawPivot.position.set(0, 0.25, -0.3);
    head.add(jawPivot);
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.45, 1.9), shell);
    jaw.position.set(0, -0.25, 0.85);
    jawPivot.add(jaw);
    const servo = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.3, 0.55, 20),
      new THREE.MeshStandardMaterial({ color: '#d9a441', roughness: 0.4, metalness:0.5 })
    );
    servo.rotation.z = Math.PI / 2;
    servo.position.set(0, 0.25, -0.3);
    head.add(servo);

    // neck + turntable pedestal
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 0.7, 16), dark);
    neck.position.y = -0.35;
    head.add(neck);
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.35, 0.35, 24),
      new THREE.MeshStandardMaterial({ color: '#1c1c28', roughness: 0.7 })
    );
    ped.position.y = -0.85;
    head.add(ped);

    // antenna
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 8), dark);
    rod.position.set(0.95, 2.7, -0.4);
    head.add(rod);
    const tipMat = new THREE.MeshBasicMaterial({ color: P.red, transparent: true, opacity: 0.9 });
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), tipMat);
    tip.position.set(0.95, 3.25, -0.4);
    head.add(tip);

    // PCA9685 board + pin headers
    const pcb = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 0.09, 1.3),
      new THREE.MeshStandardMaterial({ color: '#166534', roughness: 0.6 })
    );
    pcb.position.set(0, -0.62, 0.55);
    head.add(pcb);
    const pinGeo = new THREE.BoxGeometry(0.09, 0.09, 0.09);
    const pinMat = new THREE.MeshStandardMaterial({ color: '#d9a441', metalness: 0.6, roughness: 0.35 });
    for (let i = 0; i < 8; i++) {
      const pin = new THREE.Mesh(pinGeo, pinMat);
      pin.position.set(-0.77 + i * 0.22, -0.55, 1.13);
      head.add(pin);
    }

    // world-space callouts (billboarded)
    const lblJaw = textPlane(THREE, 'ch15 · jaw servo', { size: 0.22, color: P.dim, weight: 600 });
    lblJaw.position.set(2.5, 0.35, 0.6);
    scene.add(lblJaw);
    const lblI2c = textPlane(THREE, 'i2c · 0x40 · PCA9685', { size: 0.22, color: P.dim, weight: 600 });
    lblI2c.position.set(-2.8, -0.75, 0.6);
    scene.add(lblI2c);

    // titles + captions
    const title = textPlane(THREE, 'AGROBOT HEAD', { size: 0.85, color: P.accent, weight: 800, letterSpacing: 4 });
    title.position.set(0, 4.0, 0);
    scene.add(title);
    const sub = textPlane(THREE, 'the rig behind the channel', { size: 0.32, color: P.dim, weight: 500 });
    sub.position.set(0, 3.3, 0);
    scene.add(sub);

    const caps = [
      ['the head that started it all', 0.05, 0.18],
      ['17 servos · one Pi 5 · voice over a phone hotspot', 0.26, 0.42],
      ['jaw = MG995 on PCA9685 ch15', 0.5, 0.64],
      ['now it gets its own channel', 0.72, 0.88],
    ].map(([text, a, b]) => {
      const m = textPlane(THREE, text, { size: 0.42, color: P.white, weight: 600 });
      m.position.set(0, -3.3, 0);
      scene.add(m);
      return { mesh: m, a, b };
    });

    camera.position.set(0, 1.0, 7.8);

    return {
      frame(t) {
        const tt = t * 75; // scene-seconds (deterministic)

        head.rotation.y = t * Math.PI * 4; // two full turns
        head.position.y = 0.04 * Math.sin(tt * 8.3);

        // jaw talking envelope
        const gate = Math.sin(tt * 1.9) > 0.15 ? 1 : 0.12;
        const wobble = 0.55 + 0.45 * Math.sin(tt * 8.3) * Math.sin(tt * 3.1 + 1.2);
        jawPivot.rotation.x = 0.35 * gate * wobble;

        // eye blink + pulse
        const blinkPhase = tt % 6.2;
        const blink = blinkPhase < 0.16 ? 0.15 : 1;
        const pulse = 1 + 0.12 * Math.sin(tt * 7);
        eyeL.scale.set(pulse, pulse * blink, pulse);
        eyeR.scale.set(pulse, pulse * blink, pulse);
        tipMat.opacity = 0.35 + 0.6 * (0.5 + 0.5 * Math.sin(tt * 4));

        title.material.opacity = seg(t, 0.01, 0.08);
        sub.material.opacity = seg(t, 0.05, 0.12);
        lblJaw.quaternion.copy(camera.quaternion);
        lblI2c.quaternion.copy(camera.quaternion);

        for (const c of caps) {
          c.mesh.material.opacity = Math.min(seg(t, c.a, c.a + 0.04), 1 - seg(t, c.b - 0.04, c.b));
        }

        camera.position.set(Math.sin(t * Math.PI * 2) * 0.5, 1.0 + 0.12 * Math.sin(t * Math.PI * 3), 7.8);
        camera.lookAt(0, 0.8, 0);
      },
    };
  },
};