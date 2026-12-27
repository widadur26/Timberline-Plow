import * as THREE from 'three';
import { CabinSpec } from './types';
import { ProceduralTextures } from './textures';

export interface PlowRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  bladePivot: THREE.Group;
  bladeMesh: THREE.Group;
  bladeWings: THREE.Group;
  bladeTrim: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  beaconGroup: THREE.Group;
  wheels: THREE.Group[];
  headlightGlowLeft: THREE.Mesh;
  headlightGlowRight: THREE.Mesh;
  headlightSpot: THREE.PointLight;
  boostFlameLeft: THREE.Mesh;
  boostFlameRight: THREE.Mesh;
  bladeSnowWave: THREE.Mesh;
  updateBladeWidth: (widthMeters: number, level: number) => void;
  updateSnowLoad: (amount01: number) => void;
}

function makeDirectionalShadow(
  textures: ProceduralTextures,
  w: number,
  d: number,
  offsetX = -0.9,
  offsetZ = -0.6,
  opacity = 0.56,
  y = 0.37,
): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: textures.shadowStretchMap,
    transparent: true,
    depthWrite: false,
    opacity,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.rotation.z = 0.45;
  mesh.position.set(offsetX, y, offsetZ);
  mesh.renderOrder = 1;
  return mesh;
}

function makeWarmGlowPool(
  textures: ProceduralTextures,
  size: number,
  opacity = 0.65,
  y = 0.42,
): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: textures.warmGlowPoolMap,
    transparent: true,
    depthWrite: false,
    opacity,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  mesh.renderOrder = 2;
  return mesh;
}

function makeContactShadow(
  textures: ProceduralTextures,
  w: number,
  d: number,
  opacity = 0.58,
  y = 0.36,
): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: textures.contactShadowMap,
    transparent: true,
    depthWrite: false,
    opacity,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  mesh.renderOrder = 1;
  return mesh;
}

export function createSnowPlowTruck(textures: ProceduralTextures): PlowRig {
  const root = new THREE.Group();

  // Deep grounded contact shadow right beneath chassis
  const truckShadow = makeContactShadow(textures, 3.2, 4.3, 0.72, 0.04);
  root.add(truckShadow);

  // Soft warm amber headlight light-pool projected onto the ground ahead (+Z)
  const poolCanvas = document.createElement('canvas');
  poolCanvas.width = 128;
  poolCanvas.height = 128;
  const pCtx = poolCanvas.getContext('2d')!;
  const pg = pCtx.createRadialGradient(64, 96, 4, 64, 64, 60);
  pg.addColorStop(0, 'rgba(255, 224, 148, 0.55)');
  pg.addColorStop(0.5, 'rgba(255, 200, 108, 0.2)');
  pg.addColorStop(1, 'rgba(255, 190, 90, 0)');
  pCtx.fillStyle = pg;
  pCtx.fillRect(0, 0, 128, 128);
  const poolTex = new THREE.CanvasTexture(poolCanvas);
  poolTex.colorSpace = THREE.SRGBColorSpace;
  const headlightPool = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 4.2),
    new THREE.MeshBasicMaterial({
      map: poolTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  headlightPool.rotation.x = -Math.PI / 2;
  headlightPool.position.set(0, 0.06, 3.05);
  root.add(headlightPool);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Deep, saturated vintage PBR materials (zero pastel washout!)
  const paintRed = new THREE.MeshPhysicalMaterial({
    color: 0xb82e20,
    roughness: 0.36,
    metalness: 0.14,
    clearcoat: 0.62,
    clearcoatRoughness: 0.24,
  });
  const creamTrim = new THREE.MeshStandardMaterial({
    color: 0xe6d9c2,
    roughness: 0.45,
    metalness: 0.05,
  });
  const darkSteel = new THREE.MeshStandardMaterial({
    color: 0x1e232a,
    roughness: 0.56,
    metalness: 0.72,
  });
  const chromeSteel = new THREE.MeshStandardMaterial({
    color: 0xcad3dd,
    roughness: 0.22,
    metalness: 0.9,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9962b,
    roughness: 0.32,
    metalness: 0.82,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x14171a,
    roughness: 0.94,
    metalness: 0.02,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x22384c,
    roughness: 0.1,
    metalness: 0.55,
    clearcoat: 1.0,
    emissive: 0x0f1d2a,
    emissiveIntensity: 0.25,
  });
  const woodBedMat = new THREE.MeshStandardMaterial({
    color: 0x6f4326,
    map: textures.woodWallMap,
    bumpMap: textures.woodWallBump,
    bumpScale: 0.04,
    roughness: 0.88,
    metalness: 0.0,
  });
  const saltMat = new THREE.MeshStandardMaterial({
    color: 0xe8edf4,
    map: textures.snowGrainMap,
    bumpMap: textures.snowBumpMap,
    bumpScale: 0.025,
    roughness: 0.94,
    metalness: 0.0,
  });

  // Chassis frame & side tanks
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.24, 2.52), darkSteel);
  chassis.position.set(0, 0.44, -0.04);
  chassis.castShadow = true;
  bodyGroup.add(chassis);

  const tankGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.56, 12).rotateX(Math.PI / 2);
  const tankL = new THREE.Mesh(tankGeo, darkSteel);
  tankL.position.set(-0.68, 0.44, -0.08);
  const tankR = new THREE.Mesh(tankGeo, darkSteel);
  tankR.position.set(0.68, 0.44, -0.08);
  bodyGroup.add(tankL, tankR);

  // Rear flatbed base + wooden slatted stake rails
  const bedBase = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.15, 1.3), darkSteel);
  bedBase.position.set(0, 0.62, -0.8);
  bedBase.castShadow = true;
  bodyGroup.add(bedBase);

  const stakeGeo = new THREE.BoxGeometry(0.08, 0.54, 0.08);
  [-0.71, 0.71].forEach((px) => {
    [-1.38, -0.8, -0.22].forEach((pz) => {
      const p = new THREE.Mesh(stakeGeo, darkSteel);
      p.position.set(px, 0.92, pz);
      p.castShadow = true;
      bodyGroup.add(p);
    });
    [0.78, 0.96, 1.13].forEach((py) => {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.13, 1.24), woodBedMat);
      slat.position.set(px, py, -0.8);
      slat.castShadow = true;
      bodyGroup.add(slat);
    });
  });
  [0.78, 0.96, 1.13].forEach((py) => {
    const backSlat = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.13, 0.06), woodBedMat);
    backSlat.position.set(0, py, -1.4);
    backSlat.castShadow = true;
    bodyGroup.add(backSlat);
  });

  // Mounted side shovel
  const shovelHandle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.024, 1.04, 8).rotateX(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xa47a4d, roughness: 0.85 }),
  );
  shovelHandle.position.set(-0.78, 0.98, -0.86);
  const shovelScoop = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.24), chromeSteel);
  shovelScoop.position.set(-0.78, 0.98, -0.32);
  bodyGroup.add(shovelHandle, shovelScoop);

  // Salt pile inside bed
  const saltMound = new THREE.Mesh(new THREE.DodecahedronGeometry(0.48, 1), saltMat);
  saltMound.scale.set(1.25, 0.72, 1.12);
  saltMound.position.set(0, 0.96, -0.8);
  saltMound.castShadow = true;
  bodyGroup.add(saltMound);

  // Solid sculpted hood & wheel arches
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.56, 0.92), paintRed);
  hood.position.set(0, 0.84, 0.72);
  hood.castShadow = true;
  hood.receiveShadow = true;
  bodyGroup.add(hood);

  // Smooth rounded top hood crown
  const crown = new THREE.Mesh(
    new THREE.CylinderGeometry(0.48, 0.56, 0.9, 12).rotateX(Math.PI / 2),
    paintRed,
  );
  crown.scale.set(1.06, 0.34, 1.0);
  crown.position.set(0, 1.08, 0.7);
  crown.castShadow = true;
  bodyGroup.add(crown);

  // Rounded front fenders over front tires
  const fenderGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.32, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2);
  [-0.68, 0.68].forEach((fx) => {
    const f = new THREE.Mesh(fenderGeo, paintRed);
    f.position.set(fx, 0.54, 0.72);
    f.castShadow = true;
    bodyGroup.add(f);
  });

  // Heavy front bumper & recessed chrome radiator grille
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.16, 0.18), darkSteel);
  bumper.position.set(0, 0.52, 1.24);
  bumper.castShadow = true;
  bodyGroup.add(bumper);

  const grilleBacking = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.32, 0.06), darkSteel);
  grilleBacking.position.set(0, 0.8, 1.18);
  bodyGroup.add(grilleBacking);
  for (let i = -1; i <= 1; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.045, 0.09), chromeSteel);
    bar.position.set(0, 0.8 + i * 0.09, 1.2);
    bodyGroup.add(bar);
  }

  // Cab lower body (red) + crisp recessed dark glass cabin + cream vintage roof
  const cabLower = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.52, 0.96), paintRed);
  cabLower.position.set(0, 0.94, 0.08);
  cabLower.castShadow = true;
  bodyGroup.add(cabLower);

  // Dark tinted cab glass core with clean thick cream pillars at 4 corners
  const glassCore = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.48, 0.86), glassMat);
  glassCore.position.set(0, 1.4, 0.08);
  bodyGroup.add(glassCore);

  const pillarGeo = new THREE.BoxGeometry(0.11, 0.52, 0.11);
  [
    [-0.63, 0.51],
    [0.63, 0.51],
    [-0.63, -0.35],
    [0.63, -0.35],
  ].forEach(([px, pz]) => {
    const pil = new THREE.Mesh(pillarGeo, creamTrim);
    pil.position.set(px, 1.4, pz);
    bodyGroup.add(pil);
  });

  // Cream vintage roof cap + 3 glowing amber clearance marker lights
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.14, 1.06), creamTrim);
  roof.position.set(0, 1.69, 0.08);
  roof.castShadow = true;
  bodyGroup.add(roof);

  const markerMat = new THREE.MeshStandardMaterial({
    color: 0xffc858,
    emissive: 0xff9414,
    emissiveIntensity: 1.9,
  });
  [-0.36, 0, 0.36].forEach((mx) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), markerMat);
    m.position.set(mx, 1.78, 0.52);
    bodyGroup.add(m);
  });

  // Glowing twin red rear taillights
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xff5a45,
    emissive: 0xe62818,
    emissiveIntensity: 2.0,
  });
  [-0.56, 0.56].forEach((tx) => {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.06), tailMat);
    tl.position.set(tx, 0.62, -1.46);
    bodyGroup.add(tl);
  });

  // Side running boards & chrome mirrors
  [-0.78, 0.78].forEach((sx) => {
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.78), darkSteel);
    step.position.set(sx, 0.36, 0.08);
    bodyGroup.add(step);

    const mirrorArm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 0.03), chromeSteel);
    mirrorArm.position.set(sx + (sx > 0 ? 0.04 : -0.04), 1.36, 0.42);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.11), chromeSteel);
    mirror.position.set(sx + (sx > 0 ? 0.14 : -0.14), 1.39, 0.42);
    bodyGroup.add(mirrorArm, mirror);
  });

  // Exhaust stack behind cab
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 1.24, 10), darkSteel);
  stack.position.set(0.64, 1.34, -0.44);
  stack.castShadow = true;
  const stackCap = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.055, 0.12, 10), chromeSteel);
  stackCap.position.set(0.64, 1.98, -0.44);
  bodyGroup.add(stack, stackCap);

  // Rotating amber roof beacon
  const beaconGroup = new THREE.Group();
  beaconGroup.position.set(0, 1.78, 0.12);
  const beaconBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.09, 12), darkSteel);
  const beaconDome = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095, 0.115, 0.2, 12),
    new THREE.MeshStandardMaterial({
      color: 0xffa828,
      emissive: 0xff8c08,
      emissiveIntensity: 1.7,
      roughness: 0.16,
    }),
  );
  beaconDome.position.y = 0.13;
  const beaconBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.04, 0.13),
    new THREE.MeshStandardMaterial({ color: 0xffe094, emissive: 0xffaa28, emissiveIntensity: 1.3 }),
  );
  beaconBar.position.y = 0.13;
  beaconGroup.add(beaconBase, beaconDome, beaconBar);
  bodyGroup.add(beaconGroup);

  // Warm round headlights
  const hlMat = new THREE.MeshStandardMaterial({
    color: 0xfff0c4,
    emissive: 0xffc658,
    emissiveIntensity: 1.9,
    roughness: 0.1,
  });
  const hlBezelGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.12, 14).rotateX(Math.PI / 2);
  const hlLensGeo = new THREE.CircleGeometry(0.115, 14);
  const leftBezel = new THREE.Mesh(hlBezelGeo, chromeSteel);
  leftBezel.position.set(-0.52, 0.82, 1.18);
  const headlightGlowLeft = new THREE.Mesh(hlLensGeo, hlMat);
  headlightGlowLeft.position.set(-0.52, 0.82, 1.245);
  const rightBezel = new THREE.Mesh(hlBezelGeo, chromeSteel);
  rightBezel.position.set(0.52, 0.82, 1.18);
  const headlightGlowRight = new THREE.Mesh(hlLensGeo, hlMat);
  headlightGlowRight.position.set(0.52, 0.82, 1.245);

  const headlightSpot = new THREE.PointLight(0xffc96b, 2.0, 9.5, 1.6);
  headlightSpot.position.set(0, 1.0, 2.2);
  bodyGroup.add(leftBezel, headlightGlowLeft, rightBezel, headlightGlowRight, headlightSpot);

  // Boost exhaust puff cones
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffcf6e, transparent: true, opacity: 0.85 });
  const flameGeo = new THREE.ConeGeometry(0.14, 0.68, 8).rotateX(-Math.PI / 2);
  const boostFlameLeft = new THREE.Mesh(flameGeo, flameMat);
  boostFlameLeft.position.set(-0.42, 0.42, -1.72);
  boostFlameLeft.visible = false;
  const boostFlameRight = new THREE.Mesh(flameGeo, flameMat);
  boostFlameRight.position.set(0.42, 0.42, -1.72);
  boostFlameRight.visible = false;
  bodyGroup.add(boostFlameLeft, boostFlameRight);

  // 4 chunky realistic snow tires with tight rubber treads & clean recessed steel rims (NO spokes!)
  const wheels: THREE.Group[] = [];
  const wheelCoords: [number, number, number][] = [
    [-0.78, 0.36, 0.72],
    [0.78, 0.36, 0.72],
    [-0.78, 0.39, -0.8],
    [0.78, 0.39, -0.8],
  ];
  const tireGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.32, 18).rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.34, 14).rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.37, 10).rotateZ(Math.PI / 2);
  const lugGeo = new THREE.BoxGeometry(0.33, 0.055, 0.075);

  wheelCoords.forEach(([x, y, z], idx) => {
    const wg = new THREE.Group();
    wg.position.set(x, y, z);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, darkSteel);
    const hub = new THREE.Mesh(hubGeo, creamTrim);
    wg.add(tire, rim, hub);

    // 10 tight tread lugs hugging the outer tire circumference
    const lugCount = 10;
    for (let i = 0; i < lugCount; i++) {
      const ang = (i / lugCount) * Math.PI * 2;
      const lug = new THREE.Mesh(lugGeo, tireMat);
      lug.position.set(0, Math.cos(ang) * 0.355, Math.sin(ang) * 0.355);
      lug.rotation.x = -ang;
      wg.add(lug);
    }

    if (idx >= 2) wg.scale.set(1.06, 1.06, 1.06);
    bodyGroup.add(wg);
    wheels.push(wg);
  });

  // Front hydraulic arms & TRUE FORWARD-CUPPED curved yellow-steel snowplow blade!
  const bladePivot = new THREE.Group();
  bladePivot.position.set(0, 0.38, 1.24);
  bodyGroup.add(bladePivot);

  const armGeo = new THREE.BoxGeometry(0.11, 0.11, 0.64);
  const leftArm = new THREE.Mesh(armGeo, darkSteel);
  leftArm.position.set(-0.42, 0.02, 0.28);
  const rightArm = new THREE.Mesh(armGeo, darkSteel);
  rightArm.position.set(0.42, 0.02, 0.28);
  const crossArm = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.12, 0.12), darkSteel);
  crossArm.position.set(0, 0.02, 0.44);
  const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.54, 8), brassMat);
  piston.position.set(0, 0.24, 0.28);
  piston.rotation.x = 0.58;
  bladePivot.add(leftArm, rightArm, crossArm, piston);

  const bladeMesh = new THREE.Group();
  bladeMesh.position.set(0, 0.06, 0.66);
  bladePivot.add(bladeMesh);

  // Build guaranteed wide-along-X concave curved blade facing +Z using half-cylinder shell
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.bladeMetalMap,
    bumpMap: textures.bladeMetalBump,
    bumpScale: 0.03,
    roughness: 0.36,
    metalness: 0.52,
    side: THREE.DoubleSide,
  });
  const bladeCurveGeo = new THREE.CylinderGeometry(0.55, 0.55, 1.0, 14, 1, true, -0.78, 1.56);
  bladeCurveGeo.rotateZ(Math.PI / 2); // blade width strictly along X
  bladeCurveGeo.rotateY(Math.PI); // concave scoop opens forward toward +Z

  const bladePlate = new THREE.Mesh(bladeCurveGeo, bladeMat);
  bladePlate.position.set(0, 0.04, 0.52);
  bladePlate.castShadow = true;
  bladePlate.receiveShadow = true;
  bladeMesh.add(bladePlate);

  // Solid steel backing ribs & bottom scraper lip flush behind concave scoop
  const backPlate = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.62, 0.08), darkSteel);
  backPlate.position.set(0, 0.04, -0.05);
  bladeMesh.add(backPlate);

  const scraperLip = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.11, 0.12), chromeSteel);
  scraperLip.position.set(0, -0.34, 0.12);
  bladeMesh.add(scraperLip);

  const bladeTrim: THREE.Mesh<THREE.BufferGeometry, THREE.Material> = new THREE.Mesh(
    new THREE.BoxGeometry(1.0, 0.09, 0.14),
    paintRed,
  );
  bladeTrim.position.set(0, 0.42, 0.1);
  bladeMesh.add(bladeTrim);

  // Upgradeable side wings (appear at bladeWidth Lv 3+)
  const bladeWings = new THREE.Group();
  const wingGeo = new THREE.BoxGeometry(0.36, 0.68, 0.09);
  const leftWing = new THREE.Mesh(wingGeo, brassMat);
  leftWing.position.set(-0.56, 0.04, 0.14);
  leftWing.rotation.y = 0.45;
  const rightWing = new THREE.Mesh(wingGeo, brassMat);
  rightWing.position.set(0.56, 0.04, 0.14);
  rightWing.rotation.y = -0.45;
  bladeWings.add(leftWing, rightWing);
  bladeWings.visible = false;
  bladeMesh.add(bladeWings);

  // Corner orange snow-plow marker poles
  const flagGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.68, 6);
  const leftFlag = new THREE.Mesh(flagGeo, darkSteel);
  leftFlag.position.set(-0.92, 0.56, 0.02);
  const rightFlag = new THREE.Mesh(flagGeo, darkSteel);
  rightFlag.position.set(0.92, 0.56, 0.02);
  const tipGeo = new THREE.SphereGeometry(0.052, 8, 8);
  const tipMat = new THREE.MeshStandardMaterial({ color: 0xff6230, emissive: 0xd63c22, emissiveIntensity: 0.7 });
  const lTip = new THREE.Mesh(tipGeo, tipMat);
  lTip.position.y = 0.35;
  leftFlag.add(lTip);
  const rTip = new THREE.Mesh(tipGeo, tipMat);
  rTip.position.y = 0.35;
  rightFlag.add(rTip);
  bladeMesh.add(leftFlag, rightFlag);

  // Live curling snow wave nested INSIDE the concave yellow scoop!
  const waveGeo = new THREE.CylinderGeometry(0.28, 0.32, 0.94, 12);
  waveGeo.rotateZ(Math.PI / 2);
  const bladeSnowWave = new THREE.Mesh(
    waveGeo,
    new THREE.MeshStandardMaterial({
      color: 0xf4f8ff,
      map: textures.snowGrainMap,
      bumpMap: textures.snowBumpMap,
      bumpScale: 0.03,
      roughness: 0.85,
    }),
  );
  bladeSnowWave.position.set(0, -0.06, 0.28);
  bladeSnowWave.scale.set(1.85, 0.01, 0.01);
  bladeSnowWave.visible = false;
  bladeMesh.add(bladeSnowWave);

  let currentBladeW = 1.85;
  const updateBladeWidth = (widthMeters: number, level: number) => {
    currentBladeW = widthMeters;
    bladePlate.scale.set(widthMeters, 1.0, 1.0);
    backPlate.scale.set(widthMeters, 1.0, 1.0);
    scraperLip.scale.set(widthMeters, 1.0, 1.0);
    bladeTrim.scale.set(widthMeters, 1.0, 1.0);
    bladeSnowWave.scale.x = widthMeters * 0.94;
    leftWing.position.x = -widthMeters * 0.5 - 0.1;
    rightWing.position.x = widthMeters * 0.5 + 0.1;
    bladeWings.visible = level >= 3;
    leftFlag.position.x = -widthMeters * 0.49;
    rightFlag.position.x = widthMeters * 0.49;
    if (level >= 5) {
      bladeTrim.material = brassMat;
    } else if (level >= 3) {
      bladeTrim.material = creamTrim;
    } else {
      bladeTrim.material = paintRed;
    }
  };

  const updateSnowLoad = (amount01: number) => {
    const clamped = Math.max(0, Math.min(1, amount01));
    if (clamped < 0.04) {
      bladeSnowWave.visible = false;
      return;
    }
    bladeSnowWave.visible = true;
    bladeSnowWave.scale.set(
      currentBladeW * (0.86 + clamped * 0.14),
      0.34 + clamped * 0.96,
      0.38 + clamped * 0.92,
    );
    bladeSnowWave.position.y = -0.14 + clamped * 0.2;
    bladeSnowWave.rotation.x += 0.09 * clamped;
  };

  updateBladeWidth(1.85, 1);

  return {
    root,
    bodyGroup,
    bladePivot,
    bladeMesh,
    bladeWings,
    bladeTrim,
    beaconGroup,
    wheels,
    headlightGlowLeft,
    headlightGlowRight,
    headlightSpot,
    boostFlameLeft,
    boostFlameRight,
    bladeSnowWave,
    updateBladeWidth,
    updateSnowLoad,
  };
}

export interface CabinResult {
  group: THREE.Group;
  chimneyTip: THREE.Vector3;
  halfW: number;
  halfD: number;
}

export function createAlpineCabin(spec: CabinSpec, textures: ProceduralTextures): CabinResult {
  const s = spec.scale ?? 1;
  const group = new THREE.Group();
  group.position.set(spec.x, 0, spec.z);
  group.rotation.y = spec.rotY;
  group.scale.setScalar(s);

  const dims =
    spec.style === 'lodge'
      ? { w: 5.4, d: 3.9, h: 2.55 }
      : spec.style === 'bakery'
        ? { w: 4.3, d: 3.3, h: 2.3 }
        : spec.style === 'chalet'
          ? { w: 4.1, d: 3.4, h: 2.35 }
          : { w: 3.5, d: 2.9, h: 2.05 };

  // Grounded dark AO shadow base + elongated golden-hour directional shadow
  group.add(makeContactShadow(textures, dims.w + 2.5, dims.d + 2.5, 0.64, 0.36));
  group.add(makeDirectionalShadow(textures, dims.w + 3.8, dims.d + 2.8, -1.6, -1.1, 0.5, 0.35));

  // Cozy warm fireplace glow spilled onto snow outside front facade
  const frontGlow = makeWarmGlowPool(textures, dims.w * 1.15, 0.48, 0.44);
  frontGlow.position.z = dims.d * 0.78;
  group.add(frontGlow);

  const wallTint =
    spec.style === 'bakery'
      ? 0x9b6e4a
      : spec.style === 'lodge'
        ? 0x5d3924
        : spec.style === 'chalet'
          ? 0x7c5032
          : 0x6e462c;

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x635d58,
    map: textures.cobbleMap,
    bumpMap: textures.cobbleBump,
    bumpScale: 0.05,
    roughness: 0.92,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: wallTint,
    map: textures.woodWallMap,
    bumpMap: textures.woodWallBump,
    bumpScale: 0.04,
    roughness: 0.88,
    metalness: 0.0,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x2d1b12, roughness: 0.92 });
  const roofMat = new THREE.MeshStandardMaterial({
    color: spec.style === 'bakery' ? 0x6d2a20 : 0x3a2821,
    map: textures.roofShingleMap,
    bumpMap: textures.roofShingleBump,
    bumpScale: 0.045,
    roughness: 0.9,
  });
  const snowCapMat = new THREE.MeshStandardMaterial({
    color: 0xedf3fb,
    map: textures.snowGrainMap,
    bumpMap: textures.snowBumpMap,
    bumpScale: 0.035,
    roughness: 0.86,
    metalness: 0.0,
  });
  const winGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffd07a,
    map: textures.windowGlowMap,
    emissive: 0xff9d28,
    emissiveMap: textures.windowGlowMap,
    emissiveIntensity: 1.4,
    roughness: 0.25,
  });

  // Stone foundation seated deeply into ground
  const found = new THREE.Mesh(new THREE.BoxGeometry(dims.w + 0.32, 0.72, dims.d + 0.32), stoneMat);
  found.position.y = 0.24;
  found.castShadow = true;
  found.receiveShadow = true;
  group.add(found);

  // Main timber walls
  const walls = new THREE.Mesh(new THREE.BoxGeometry(dims.w, dims.h, dims.d), woodMat);
  walls.position.y = 0.52 + dims.h / 2;
  walls.castShadow = true;
  walls.receiveShadow = true;
  group.add(walls);

  // Corner dark timber posts
  const postGeo = new THREE.BoxGeometry(0.26, dims.h + 0.08, 0.26);
  [
    [-dims.w / 2, -dims.d / 2],
    [dims.w / 2, -dims.d / 2],
    [-dims.w / 2, dims.d / 2],
    [dims.w / 2, dims.d / 2],
  ].forEach(([cx, cz]) => {
    const p = new THREE.Mesh(postGeo, trimMat);
    p.position.set(cx, 0.52 + dims.h / 2, cz);
    group.add(p);
  });

  // Gabled timber roof
  const overhangX = 0.52;
  const overhangZ = 0.52;
  const roofH = dims.d * 0.58;
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-dims.d / 2 - overhangZ, 0);
  roofShape.lineTo(0, roofH);
  roofShape.lineTo(dims.d / 2 + overhangZ, 0);
  roofShape.lineTo(dims.d / 2 + overhangZ - 0.14, -0.16);
  roofShape.lineTo(0, roofH - 0.2);
  roofShape.lineTo(-dims.d / 2 - overhangZ + 0.14, -0.16);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: dims.w + overhangX * 2,
    bevelEnabled: false,
  });
  roofGeo.center();
  roofGeo.rotateY(Math.PI / 2);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = 0.52 + dims.h + roofH * 0.45;
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);

  // Thick sculpted snow blanket with rounded beveled ridge
  const capShape = new THREE.Shape();
  capShape.moveTo(-dims.d / 2 - overhangZ - 0.08, 0.04);
  capShape.quadraticCurveTo(-dims.d * 0.25, roofH * 0.68, 0, roofH + 0.3);
  capShape.quadraticCurveTo(dims.d * 0.25, roofH * 0.68, dims.d / 2 + overhangZ + 0.08, 0.04);
  capShape.lineTo(dims.d / 2 + overhangZ - 0.08, -0.06);
  capShape.lineTo(0, roofH + 0.02);
  capShape.lineTo(-dims.d / 2 - overhangZ + 0.08, -0.06);
  capShape.closePath();

  const capGeo = new THREE.ExtrudeGeometry(capShape, {
    depth: dims.w + overhangX * 2 + 0.18,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.08,
    bevelSegments: 3,
  });
  capGeo.center();
  capGeo.rotateY(Math.PI / 2);
  const snowCap = new THREE.Mesh(capGeo, snowCapMat);
  snowCap.position.y = 0.52 + dims.h + roofH * 0.5 + 0.1;
  snowCap.castShadow = true;
  snowCap.receiveShadow = true;
  group.add(snowCap);

  // Stone chimney with snow rim
  const chimX = dims.w * 0.28;
  const chimZ = -dims.d * 0.18;
  const chimH = dims.h + roofH + 1.1;
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.72, chimH, 0.72), stoneMat);
  chimney.position.set(chimX, chimH / 2 + 0.2, chimZ);
  chimney.castShadow = true;
  const chimLip = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.18, 0.9), stoneMat);
  chimLip.position.set(chimX, chimH + 0.2, chimZ);
  const chimSnow = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.1, 0.94), snowCapMat);
  chimSnow.position.set(chimX, chimH + 0.32, chimZ);
  group.add(chimney, chimLip, chimSnow);

  // Front door, wreath & warm lantern
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.44, 0.12), trimMat);
  door.position.set(0, 1.2, dims.d / 2 + 0.03);
  const wreath = new THREE.Mesh(
    new THREE.TorusGeometry(0.19, 0.055, 8, 12),
    new THREE.MeshStandardMaterial({ color: 0x245430, roughness: 0.88 }),
  );
  wreath.position.set(0, 1.45, dims.d / 2 + 0.11);
  const sconce = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.22, 0.14),
    new THREE.MeshStandardMaterial({ color: 0xffefc0, emissive: 0xffa028, emissiveIntensity: 2.0 }),
  );
  sconce.position.set(0.68, 1.6, dims.d / 2 + 0.14);
  group.add(door, wreath, sconce);

  if (spec.style === 'bakery') {
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(dims.w * 0.74, 0.12, 0.98),
      new THREE.MeshStandardMaterial({ map: textures.awningMap, roughness: 0.84 }),
    );
    awning.position.set(0, 1.98, dims.d / 2 + 0.44);
    awning.rotation.x = 0.28;
    awning.castShadow = true;
    // Place snow lip neatly along back edge so red-and-cream stripes stay crystal clear!
    const awningSnow = new THREE.Mesh(new THREE.BoxGeometry(dims.w * 0.72, 0.09, 0.42), snowCapMat);
    awningSnow.position.set(0, 2.13, dims.d / 2 + 0.2);
    awningSnow.rotation.x = 0.28;
    group.add(awning, awningSnow);
  }

  // Mullioned warm windows with wooden shutters & tiny icicles!
  const shutterMat = new THREE.MeshStandardMaterial({ color: 0x3a2417, roughness: 0.9 });
  const icicleMat = new THREE.MeshPhysicalMaterial({
    color: 0xdff0ff,
    roughness: 0.08,
    metalness: 0.1,
    transparent: true,
    opacity: 0.8,
  });
  const icicleGeo = new THREE.ConeGeometry(0.032, 0.24, 5);
  icicleGeo.rotateX(Math.PI);

  const addWindow = (wx: number, wy: number, wz: number, rotY: number) => {
    const wg = new THREE.Group();
    wg.position.set(wx, wy, wz);
    wg.rotation.y = rotY;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.84, 0.12), trimMat);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.68, 0.14), winGlowMat);
    const sillSnow = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.12, 0.28), snowCapMat);
    sillSnow.position.set(0, -0.44, 0.1);
    const shL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.82, 0.06), shutterMat);
    shL.position.set(-0.56, 0, 0.04);
    const shR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.82, 0.06), shutterMat);
    shR.position.set(0.56, 0, 0.04);
    wg.add(frame, pane, sillSnow, shL, shR);
    group.add(wg);
  };
  // Glinting eaves icicles along front overhang
  for (let ix = -dims.w * 0.42; ix <= dims.w * 0.42; ix += 0.68) {
    const ic = new THREE.Mesh(icicleGeo, icicleMat);
    ic.position.set(ix, 0.52 + dims.h - 0.08, dims.d / 2 + overhangZ - 0.08);
    ic.scale.y = 0.7 + ((Math.abs(ix) * 13) % 1) * 0.75;
    group.add(ic);
  }
  addWindow(-dims.w * 0.31, 1.56, dims.d / 2 + 0.02, 0);
  addWindow(dims.w * 0.31, 1.56, dims.d / 2 + 0.02, 0);
  addWindow(-dims.w * 0.26, 1.56, -dims.d / 2 - 0.02, Math.PI);
  addWindow(dims.w * 0.26, 1.56, -dims.d / 2 - 0.02, Math.PI);
  addWindow(dims.w / 2 + 0.02, 1.56, 0, Math.PI / 2);
  addWindow(-dims.w / 2 - 0.02, 1.56, 0, -Math.PI / 2);

  const localTip = new THREE.Vector3(chimX * s, (chimH + 0.38) * s, chimZ * s);
  localTip.applyAxisAngle(new THREE.Vector3(0, 1, 0), spec.rotY);
  localTip.add(new THREE.Vector3(spec.x, 0, spec.z));

  return {
    group,
    chimneyTip: localTip,
    halfW: ((dims.w + 0.48) * s) / 2,
    halfD: ((dims.d + 0.48) * s) / 2,
  };
}

export function createPineTree(scale = 1, textures: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();

  // Soft dark AO shadow base + elongated directional winter drop shadow
  g.add(makeContactShadow(textures, 3.3, 3.3, 0.66, 0.38));
  g.add(makeDirectionalShadow(textures, 3.8, 2.4, -1.2, -0.75, 0.46, 0.36));

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b2619, roughness: 0.96 });
  const deepGreen = new THREE.MeshStandardMaterial({
    color: Math.random() > 0.5 ? 0x1e4030 : 0x244a37,
    roughness: 0.92,
  });
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xecf3fb,
    map: textures.snowGrainMap,
    bumpMap: textures.snowBumpMap,
    bumpScale: 0.03,
    roughness: 0.88,
  });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 1.45, 8), trunkMat);
  trunk.position.y = 0.65;
  trunk.castShadow = true;
  g.add(trunk);

  // Lush asymmetric sculpted pine boughs + puffy snow cushions (NO flat zebra rings!)
  const layers = [
    { y: 1.35, r: 1.25, h: 1.35, clumps: 5 },
    { y: 2.15, r: 0.98, h: 1.2, clumps: 4 },
    { y: 2.9, r: 0.68, h: 1.05, clumps: 3 },
  ];
  layers.forEach((L, li) => {
    const core = new THREE.Mesh(new THREE.ConeGeometry(L.r, L.h, 8), deepGreen);
    core.position.y = L.y;
    core.rotation.y = li * 0.65;
    core.castShadow = true;
    core.receiveShadow = true;
    g.add(core);

    // Rounded organic pine branch tufts with soft snow pillows sitting ON TOP of each branch
    for (let c = 0; c < L.clumps; c++) {
      const ang = (c / L.clumps) * Math.PI * 2 + li * 0.7;
      const dist = L.r * 0.42;
      const bough = new THREE.Mesh(new THREE.DodecahedronGeometry(L.r * 0.44, 0), deepGreen);
      bough.scale.set(1.15, 0.62, 1.0);
      bough.position.set(Math.cos(ang) * dist, L.y - L.h * 0.22, Math.sin(ang) * dist);
      bough.castShadow = true;
      g.add(bough);

      const pillow = new THREE.Mesh(new THREE.SphereGeometry(L.r * 0.34, 8, 6), snowMat);
      pillow.scale.set(1.22, 0.42, 1.05);
      pillow.position.set(Math.cos(ang) * dist * 1.02, L.y - L.h * 0.04, Math.sin(ang) * dist * 1.02);
      g.add(pillow);
    }
  });

  // Top snowy spire tuft
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.72, 7), snowMat);
  tip.position.y = 3.55;
  g.add(tip);

  g.scale.setScalar(scale);
  return g;
}

export function createStreetLamp(textures?: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  if (textures) {
    g.add(makeContactShadow(textures, 1.2, 1.2, 0.5, 0.34));
    g.add(makeWarmGlowPool(textures, 5.2, 0.56, 0.44));
  }

  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1a2026, roughness: 0.48, metalness: 0.78 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd99935, roughness: 0.28, metalness: 0.85 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xfff0c0,
    emissive: 0xffa82c,
    emissiveIntensity: 2.2,
    roughness: 0.14,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 0.5, 8), ironMat);
  base.position.y = 0.22;
  base.castShadow = true;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.088, 2.7, 8), ironMat);
  pole.position.y = 1.62;
  pole.castShadow = true;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.13, 0.12, 8), brassMat);
  collar.position.y = 2.9;
  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.4, 0.28), glowMat);
  bulb.position.y = 3.14;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.22, 4), ironMat);
  cap.rotation.y = Math.PI / 4;
  cap.position.y = 3.44;
  g.add(base, pole, collar, bulb, cap);
  return g;
}

export function createSnowman(scale = 1, textures?: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  if (textures) g.add(makeContactShadow(textures, 1.8, 1.8, 0.54, 0.34));

  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf4f8fe, roughness: 0.86 });
  const coalMat = new THREE.MeshStandardMaterial({ color: 0x161a20, roughness: 0.7 });
  const scarfMat = new THREE.MeshStandardMaterial({ color: 0xc23020, roughness: 0.86 });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0xe66a1e, roughness: 0.65 });
  const twigMat = new THREE.MeshStandardMaterial({ color: 0x452d1f, roughness: 0.94 });

  const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.56, 16, 12), snowMat);
  b1.position.y = 0.58;
  b1.castShadow = true;
  const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.41, 16, 12), snowMat);
  b2.position.y = 1.32;
  b2.castShadow = true;
  const b3 = new THREE.Mesh(new THREE.SphereGeometry(0.29, 16, 12), snowMat);
  b3.position.y = 1.86;
  b3.castShadow = true;

  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.082, 8, 16), scarfMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 1.62;
  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.36, 0.06), scarfMat);
  scarfTail.position.set(0.16, 1.44, 0.24);
  scarfTail.rotation.z = -0.25;

  const armGeo = new THREE.CylinderGeometry(0.025, 0.035, 0.62, 6);
  const armL = new THREE.Mesh(armGeo, twigMat);
  armL.position.set(-0.56, 1.44, 0);
  armL.rotation.z = 0.85;
  const armR = new THREE.Mesh(armGeo, twigMat);
  armR.position.set(0.56, 1.44, 0);
  armR.rotation.z = -0.85;

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.28, 8).rotateX(Math.PI / 2), noseMat);
  nose.position.set(0, 1.86, 0.34);

  const eyeGeo = new THREE.SphereGeometry(0.036, 6, 6);
  const le = new THREE.Mesh(eyeGeo, coalMat);
  le.position.set(-0.1, 1.95, 0.25);
  const re = new THREE.Mesh(eyeGeo, coalMat);
  re.position.set(0.1, 1.95, 0.25);

  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 14), coalMat);
  hatBrim.position.y = 2.1;
  const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.34, 14), coalMat);
  hatTop.position.y = 2.28;
  hatTop.castShadow = true;
  const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.22, 0.07, 14), scarfMat);
  hatBand.position.y = 2.16;

  g.add(b1, b2, b3, scarf, scarfTail, armL, armR, nose, le, re, hatBrim, hatTop, hatBand);
  g.scale.setScalar(scale);
  return g;
}

export function createMarketStall(textures: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  g.add(makeContactShadow(textures, 3.0, 2.2, 0.56, 0.34));

  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodWallMap,
    bumpMap: textures.woodWallBump,
    bumpScale: 0.035,
    color: 0x7a4e32,
    roughness: 0.9,
  });
  const awningMat = new THREE.MeshStandardMaterial({ map: textures.awningMap, roughness: 0.84 });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xedf3fb, roughness: 0.88 });

  const counter = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.98, 0.98), woodMat);
  counter.position.y = 0.44;
  counter.castShadow = true;
  counter.receiveShadow = true;
  g.add(counter);

  const postGeo = new THREE.BoxGeometry(0.11, 2.04, 0.11);
  [
    [-0.95, -0.4],
    [0.95, -0.4],
    [-0.95, 0.4],
    [0.95, 0.4],
  ].forEach(([x, z]) => {
    const p = new THREE.Mesh(postGeo, woodMat);
    p.position.set(x, 0.94, z);
    p.castShadow = true;
    g.add(p);
  });

  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 1.5), awningMat);
  roof.position.set(0, 1.98, 0.05);
  roof.rotation.x = 0.18;
  roof.castShadow = true;
  g.add(roof);

  const snow = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.1, 0.56), snowMat);
  snow.position.set(0, 2.1, -0.3);
  snow.rotation.x = 0.18;
  g.add(snow);

  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xffe8a4, emissive: 0xffa82c, emissiveIntensity: 2.0 });
  [-0.7, 0, 0.7].forEach((bx) => {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), bulbMat);
    bulb.position.set(bx, 1.74, 0.56);
    g.add(bulb);
  });

  return g;
}

export function createMailbox(textures?: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  if (textures) g.add(makeContactShadow(textures, 1.0, 1.0, 0.42, 0.34));
  const post = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 1.25, 0.12),
    new THREE.MeshStandardMaterial({ color: 0x472f20, roughness: 0.92 }),
  );
  post.position.y = 0.54;
  post.castShadow = true;
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.28, 0.48),
    new THREE.MeshStandardMaterial({ color: 0xb82e20, roughness: 0.4, metalness: 0.35 }),
  );
  box.position.y = 1.18;
  box.castShadow = true;
  const snow = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.08, 0.5),
    new THREE.MeshStandardMaterial({ color: 0xedf3fb, roughness: 0.88 }),
  );
  snow.position.y = 1.34;
  g.add(post, box, snow);
  return g;
}

export function createWoodRack(textures?: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  if (textures) g.add(makeContactShadow(textures, 2.2, 1.4, 0.48, 0.34));
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x3b261b, roughness: 0.92 });
  const logMat = new THREE.MeshStandardMaterial({ color: 0x70462a, roughness: 0.94 });
  const endMat = new THREE.MeshStandardMaterial({ color: 0xc9a070, roughness: 0.92 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.36, 0.62), frameMat);
  base.position.y = 0.18;
  g.add(base);

  const sideGeo = new THREE.BoxGeometry(0.09, 0.98, 0.58);
  const ls = new THREE.Mesh(sideGeo, frameMat);
  ls.position.set(-0.72, 0.62, 0);
  const rs = new THREE.Mesh(sideGeo, frameMat);
  rs.position.set(0.72, 0.62, 0);
  g.add(ls, rs);

  const logGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.56, 8).rotateX(Math.PI / 2);
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 5 - (row % 2); i++) {
      const log = new THREE.Mesh(logGeo, [logMat, endMat, endMat]);
      log.position.set(-0.46 + i * 0.23 + (row % 2) * 0.11, 0.46 + row * 0.19, 0);
      log.castShadow = true;
      g.add(log);
    }
  }
  return g;
}

export function createBench(textures?: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  if (textures) g.add(makeContactShadow(textures, 2.0, 1.2, 0.46, 0.34));
  const wood = new THREE.MeshStandardMaterial({ color: 0x6e4126, roughness: 0.88 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x1c2228, roughness: 0.52, metalness: 0.72 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.48), wood);
  seat.position.y = 0.56;
  seat.castShadow = true;
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.34, 0.08), wood);
  back.position.set(0, 0.86, -0.2);
  back.rotation.x = -0.14;
  back.castShadow = true;
  const legGeo = new THREE.BoxGeometry(0.08, 0.66, 0.42);
  const l1 = new THREE.Mesh(legGeo, iron);
  l1.position.set(-0.62, 0.26, 0);
  const l2 = new THREE.Mesh(legGeo, iron);
  l2.position.set(0.62, 0.26, 0);
  g.add(seat, back, l1, l2);
  return g;
}

export function createSnowRock(scale = 1, textures?: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  if (textures) g.add(makeContactShadow(textures, 2.2, 2.0, 0.5, 0.34));
  const rock = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.75, 0),
    new THREE.MeshStandardMaterial({ color: 0x525760, roughness: 0.94 }),
  );
  rock.scale.set(1.2, 0.72, 1.0);
  rock.position.y = 0.36;
  rock.castShadow = true;
  rock.receiveShadow = true;

  const snow = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.62, 0),
    new THREE.MeshStandardMaterial({ color: 0xecf3fb, roughness: 0.88 }),
  );
  snow.scale.set(1.12, 0.34, 0.92);
  snow.position.y = 0.64;
  g.add(rock, snow);
  g.scale.setScalar(scale);
  return g;
}

export function createFenceSegment(x1: number, z1: number, x2: number, z2: number): THREE.Group {
  const g = new THREE.Group();
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  const angle = Math.atan2(dx, dz);
  const wood = new THREE.MeshStandardMaterial({ color: 0x523625, roughness: 0.92 });
  const snow = new THREE.MeshStandardMaterial({ color: 0xeef4fb, roughness: 0.88 });

  const posts = Math.max(2, Math.round(len / 1.45) + 1);
  for (let i = 0; i < posts; i++) {
    const t = i / (posts - 1);
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.15, 0.15), wood);
    p.position.set(0, 0.48, -len / 2 + t * len);
    p.castShadow = true;
    g.add(p);
  }
  const railGeo = new THREE.BoxGeometry(0.08, 0.1, len);
  const r1 = new THREE.Mesh(railGeo, wood);
  r1.position.set(0, 0.56, 0);
  const r2 = new THREE.Mesh(railGeo, wood);
  r2.position.set(0, 0.86, 0);
  const rSnow = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, len), snow);
  rSnow.position.set(0, 0.94, 0);
  g.add(r1, r2, rSnow);

  g.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
  g.rotation.y = angle;
  return g;
}

export function createBonusTreatMesh(): THREE.Group {
  const g = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffc048,
    emissive: 0xe08614,
    emissiveIntensity: 0.95,
    roughness: 0.24,
    metalness: 0.78,
  });
  const redMat = new THREE.MeshStandardMaterial({
    color: 0xb82e20,
    roughness: 0.42,
    metalness: 0.12,
  });

  const box = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.48, 0.56), redMat);
  box.position.y = 0.52;
  box.castShadow = true;
  const ribbonX = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.52, 0.11), goldMat);
  ribbonX.position.y = 0.52;
  const ribbonZ = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.52, 0.6), goldMat);
  ribbonZ.position.y = 0.52;
  const bow = new THREE.Mesh(new THREE.TorusKnotGeometry(0.12, 0.04, 24, 6), goldMat);
  bow.position.y = 0.84;

  // Delicate shimmering beacon ring (never a chunky flat yellow donut!)
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.46, 0.54, 28),
    new THREE.MeshBasicMaterial({
      color: 0xffc850,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.46;

  g.add(box, ribbonX, ribbonZ, bow, ring);
  return g;
}

export function createRoadBollard(): THREE.Group {
  const g = new THREE.Group();
  const stone = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.14, 0.72, 8),
    new THREE.MeshStandardMaterial({ color: 0x3b3e46, roughness: 0.88 }),
  );
  stone.position.y = 0.28;
  const reflector = new THREE.Mesh(
    new THREE.CylinderGeometry(0.116, 0.116, 0.08, 8),
    new THREE.MeshStandardMaterial({
      color: 0xffd270,
      emissive: 0xffa020,
      emissiveIntensity: 1.4,
      roughness: 0.3,
    }),
  );
  reflector.position.y = 0.52;
  const snow = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 8, 6),
    new THREE.MeshStandardMaterial({ color: 0xecf3fb, roughness: 0.88 }),
  );
  snow.scale.set(1.0, 0.42, 1.0);
  snow.position.y = 0.65;
  g.add(stone, reflector, snow);
  return g;
}

export function createAlpineMountains(textures: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x4b5c72,
    roughness: 0.94,
    flatShading: true,
  });
  const peakSnowMat = new THREE.MeshStandardMaterial({
    color: 0xdfe9f5,
    map: textures.snowGrainMap,
    roughness: 0.88,
    flatShading: true,
  });

  const peaks = [
    { x: -34, z: -38, r: 16, h: 19 },
    { x: -16, z: -42, r: 14, h: 15 },
    { x: 6, z: -44, r: 19, h: 22 },
    { x: 26, z: -38, r: 15, h: 17 },
    { x: -42, z: -18, r: 15, h: 16 },
    { x: -44, z: 6, r: 16, h: 14 },
    { x: 40, z: -18, r: 15, h: 16 },
    { x: -32, z: -26, r: 11, h: 12 },
    { x: 24, z: -26, r: 11, h: 11 },
  ];

  peaks.forEach((p, idx) => {
    const base = new THREE.Mesh(new THREE.ConeGeometry(p.r, p.h, 7), rockMat);
    base.position.set(p.x, p.h * 0.45 - 1.5, p.z);
    base.rotation.y = idx * 0.9;
    g.add(base);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(p.r * 0.62, p.h * 0.52, 7), peakSnowMat);
    cap.position.set(p.x, p.h * 0.72 - 1.5, p.z);
    cap.rotation.y = idx * 0.9;
    g.add(cap);
  });

  return g;
}
