import * as THREE from 'three';
import { CELL_SIZE, CLEAR_THRESHOLD, HALF_AREA, PLAY_AREA_SIZE, SNOW_GRID } from './config';
import { ProceduralTextures } from './textures';
import { StageDef } from './types';

// Height scale: depth 1.0 renders as 0.54m sculpted powder above cobblestone road.
const SNOW_HEIGHT_SCALE = 0.54;
const CLEAR_SINK_Y = -0.07;

const _colFresh = new THREE.Color(0xeef4fc);
const _colRoadSnow = new THREE.Color(0xbad2ec);
const _colDeep = new THREE.Color(0x9cbbe0);
const _colBank = new THREE.Color(0xfffaf0);
const _colTemp = new THREE.Color();

export class SnowField {
  public readonly mesh: THREE.Mesh;
  public readonly roadMask: Uint8Array;
  public readonly depth: Float32Array;
  public readonly initialDepth: Float32Array;
  public totalRoadCells = 0;
  public clearedRoadCells = 0;

  private readonly geometry: THREE.PlaneGeometry;
  private readonly positions: THREE.BufferAttribute;
  private readonly colors: THREE.BufferAttribute;
  private dirty = false;
  private readonly vertsPerSide = SNOW_GRID + 1;

  constructor(textures: ProceduralTextures) {
    const count = SNOW_GRID * SNOW_GRID;
    this.roadMask = new Uint8Array(count);
    this.depth = new Float32Array(count);
    this.initialDepth = new Float32Array(count);

    this.geometry = new THREE.PlaneGeometry(PLAY_AREA_SIZE, PLAY_AREA_SIZE, SNOW_GRID, SNOW_GRID);
    this.geometry.rotateX(-Math.PI / 2);

    this.positions = this.geometry.attributes.position as THREE.BufferAttribute;
    const colorArr = new Float32Array(this.positions.count * 3);
    this.colors = new THREE.BufferAttribute(colorArr, 3);
    this.geometry.setAttribute('color', this.colors);

    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: textures.snowGrainMap,
      bumpMap: textures.snowBumpMap,
      bumpScale: 0.032,
      roughness: 0.84,
      metalness: 0.03,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    this.mesh = new THREE.Mesh(this.geometry, mat);
    this.mesh.receiveShadow = true;
    this.mesh.castShadow = false;
    this.mesh.position.y = 0.0;
  }

  public loadStage(stage: StageDef): void {
    this.roadMask.fill(0);
    this.depth.fill(0);
    this.initialDepth.fill(0);
    this.totalRoadCells = 0;
    this.clearedRoadCells = 0;

    for (let gz = 0; gz < SNOW_GRID; gz++) {
      for (let gx = 0; gx < SNOW_GRID; gx++) {
        const idx = gz * SNOW_GRID + gx;
        const wx = this.gridToWorld(gx);
        const wz = this.gridToWorld(gz);

        // Smooth layered wave drifts
        const wave =
          Math.sin(wx * 0.48 + stage.id * 1.4) * Math.cos(wz * 0.42 - stage.id * 0.9) * 0.5 +
          Math.sin((wx + wz) * 0.25) * 0.5;
        let maxDepth = stage.baseSnowDepth + wave * stage.driftStrength;
        let onRoad = false;

        for (let r = 0; r < stage.roads.length; r++) {
          const rect = stage.roads[r];
          if (Math.abs(wx - rect.x) <= rect.w / 2 && Math.abs(wz - rect.z) <= rect.d / 2) {
            onRoad = true;
            const rd = (rect.depth ?? stage.baseSnowDepth) + wave * (stage.driftStrength * 0.6);
            maxDepth = Math.max(maxDepth, rd);
          }
        }

        if (onRoad) {
          this.roadMask[idx] = 1;
          this.totalRoadCells++;
          const clamped = Math.max(0.45, Math.min(1.65, maxDepth));
          this.depth[idx] = clamped;
          this.initialDepth[idx] = clamped;
        } else {
          // Off-road yard snow stays cozy and fluffy
          const yard = Math.max(0.75, Math.min(1.55, 1.05 + wave * 0.35));
          this.depth[idx] = yard;
          this.initialDepth[idx] = yard;
        }
      }
    }

    this.syncGeometry(true);
  }

  public gridToWorld(index: number): number {
    return -HALF_AREA + (index + 0.5) * CELL_SIZE;
  }

  public worldToGrid(coord: number): number {
    return Math.floor((coord + HALF_AREA) / CELL_SIZE);
  }

  public getDepthAt(wx: number, wz: number): number {
    const gx = this.worldToGrid(wx);
    const gz = this.worldToGrid(wz);
    if (gx < 0 || gz < 0 || gx >= SNOW_GRID || gz >= SNOW_GRID) return 0;
    return this.depth[gz * SNOW_GRID + gx];
  }

  /**
   * Sweeps the snowplow blade across the heightfield, pushing snow into
   * small raised side windrows and tracking newly cleared road cells.
   */
  public plowBlade(
    centerX: number,
    centerZ: number,
    dirX: number,
    dirZ: number,
    bladeWidth: number,
    boostActive: boolean,
  ): { clearedAmount: number; newlyClearedRoad: number } {
    const rightX = -dirZ;
    const rightZ = dirX;
    const halfW = bladeWidth * 0.5;
    const halfThickness = boostActive ? 0.68 : 0.48;

    const radius = halfW + 1.1;
    const minGX = Math.max(0, this.worldToGrid(centerX - radius));
    const maxGX = Math.min(SNOW_GRID - 1, this.worldToGrid(centerX + radius));
    const minGZ = Math.max(0, this.worldToGrid(centerZ - radius));
    const maxGZ = Math.min(SNOW_GRID - 1, this.worldToGrid(centerZ + radius));

    let clearedAmount = 0;
    let newlyClearedRoad = 0;
    const bankAmountPerPush = boostActive ? 0.08 : 0.14;

    for (let gz = minGZ; gz <= maxGZ; gz++) {
      for (let gx = minGX; gx <= maxGX; gx++) {
        const idx = gz * SNOW_GRID + gx;
        const d = this.depth[idx];
        if (d <= 0.001) continue;

        const wx = this.gridToWorld(gx);
        const wz = this.gridToWorld(gz);
        const rx = wx - centerX;
        const rz = wz - centerZ;

        const alongRight = rx * rightX + rz * rightZ;
        const alongFwd = rx * dirX + rz * dirZ;

        if (Math.abs(alongRight) <= halfW && Math.abs(alongFwd) <= halfThickness) {
          const wasRoadUncleared = this.roadMask[idx] === 1 && d >= CLEAR_THRESHOLD;
          const removed = boostActive ? d : d * 0.94;
          const nextDepth = Math.max(0, d - removed);
          this.depth[idx] = nextDepth < CLEAR_THRESHOLD * 0.65 ? 0 : nextDepth;
          clearedAmount += removed;

          if (wasRoadUncleared && this.depth[idx] < CLEAR_THRESHOLD) {
            this.clearedRoadCells++;
            newlyClearedRoad++;
          }

          // Gently deposit pushed snow onto the outer off-blade edge for tactile windrows
          if (!boostActive && removed > 0.18) {
            const sideSign = alongRight >= 0 ? 1 : -1;
            const edgeX = centerX + rightX * (sideSign * (halfW + 0.55));
            const edgeZ = centerZ + rightZ * (sideSign * (halfW + 0.55));
            const egx = this.worldToGrid(edgeX);
            const egz = this.worldToGrid(edgeZ);
            if (egx >= 0 && egz >= 0 && egx < SNOW_GRID && egz < SNOW_GRID) {
              const eIdx = egz * SNOW_GRID + egx;
              if (this.roadMask[eIdx] === 0) {
                this.depth[eIdx] = Math.min(1.9, this.depth[eIdx] + removed * bankAmountPerPush);
              }
            }
          }

          this.dirty = true;
        }
      }
    }

    return { clearedAmount, newlyClearedRoad };
  }

  public getClearedRatio(): number {
    if (this.totalRoadCells === 0) return 0;
    return this.clearedRoadCells / this.totalRoadCells;
  }

  public flushIfDirty(): void {
    if (!this.dirty) return;
    this.syncGeometry(false);
    this.dirty = false;
  }

  private syncGeometry(forceAll: boolean): void {
    const vSide = this.vertsPerSide;
    for (let vz = 0; vz < vSide; vz++) {
      for (let vx = 0; vx < vSide; vx++) {
        // Average surrounding 4 cells for velvety rounded edges
        let sum = 0;
        let cnt = 0;
        let anyZero = false;
        let roadNeighbor = false;

        for (let oz = -1; oz <= 0; oz++) {
          for (let ox = -1; ox <= 0; ox++) {
            const gx = vx + ox;
            const gz = vz + oz;
            if (gx >= 0 && gz >= 0 && gx < SNOW_GRID && gz < SNOW_GRID) {
              const idx = gz * SNOW_GRID + gx;
              const cellD = this.depth[idx];
              if (cellD <= 0.001) anyZero = true;
              if (this.roadMask[idx] === 1) roadNeighbor = true;
              sum += cellD;
              cnt++;
            }
          }
        }

        const avg = cnt > 0 ? sum / cnt : 0;
        const vIdx = vz * vSide + vx;

        // Sink cleared road vertices just below cobblestone surface so pavers shine cleanly
        let y: number;
        if (avg < 0.03) {
          y = CLEAR_SINK_Y;
        } else if (anyZero && avg < 0.35 && roadNeighbor) {
          y = THREE.MathUtils.lerp(CLEAR_SINK_Y, avg * SNOW_HEIGHT_SCALE * 0.85, avg / 0.35);
        } else {
          // Slight natural recess over cobblestone roads so lane silhouettes read cleanly
          const roadDip = roadNeighbor ? 0.82 : 1.04;
          y = avg * SNOW_HEIGHT_SCALE * roadDip + 0.01;
        }

        this.positions.setY(vIdx, y);

        // Cool glacier-blue tint on uncleared road lanes vs warm cream off-road snowbanks
        if (roadNeighbor && avg >= 0.03) {
          const t = Math.min(1, avg / 1.15);
          _colTemp.copy(_colRoadSnow).lerp(_colDeep, t * 0.45);
        } else if (avg > 1.2) {
          _colTemp.copy(_colFresh).lerp(_colBank, Math.min(1, (avg - 1.2) * 1.4));
        } else {
          const t = Math.min(1, avg / 1.15);
          _colTemp.copy(_colFresh).lerp(_colDeep, t * 0.35);
        }
        this.colors.setXYZ(vIdx, _colTemp.r, _colTemp.g, _colTemp.b);
      }
    }

    this.positions.needsUpdate = true;
    this.colors.needsUpdate = true;
    if (forceAll || !this.dirty) {
      this.geometry.computeVertexNormals();
    } else {
      this.geometry.computeVertexNormals();
    }
  }

  public dispose(): void {
    this.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
