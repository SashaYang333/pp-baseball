import * as THREE from "three";
import { createBaseball3D, setPawnPose } from "@/components/characters/3d";
import type { ActiveActorHandle, SceneController } from "@/components/rules/3d/canvas/types";
import type { HighlightedSpot } from "@/components/rules/3d/StadiumEffects";
import type { PlayTimelineSceneJson, Vec3 } from "@/data/glossary/sceneSchema";
import { compilePlayTimeline } from "./timelineCompiler";
import type { CompiledPlayTimeline } from "./timelineTypes";
import { updateActionPoses } from "./updateActionPoses";
import { updateActorMoves } from "./updateActorMoves";
import { updateBallFlight } from "./updateBallFlight";
import { updateUmpireAndScoreboard } from "./updateUmpireAndScoreboard";

export class TimelinePlayRuntime {
  readonly scene: PlayTimelineSceneJson;
  private readonly compiled: CompiledPlayTimeline;
  private elapsed = 0;
  private prevPlayTime = -1;
  private needsPoseReset = false;
  private lastAppliedScoreKey = "";
  private readonly throwReleasePos = new Map<number, Vec3>();
  private readonly group: THREE.Group;
  private readonly airBall: THREE.Group;
  private readonly ballShadow: THREE.Mesh;

  private readonly tmpA = new THREE.Vector3();
  private readonly tmpB = new THREE.Vector3();
  private readonly tmpPos = new THREE.Vector3();

  constructor(
    scene: PlayTimelineSceneJson,
    actors: ActiveActorHandle[],
    parentGroup: THREE.Group
  ) {
    this.scene = scene;

    // 1. Visual airborne ball + ground shadow
    this.group = new THREE.Group();
    this.airBall = createBaseball3D(0.95);
    this.airBall.visible = false;
    this.group.add(this.airBall);

    const shadowGeom = new THREE.CircleGeometry(0.16, 16);
    shadowGeom.rotateX(-Math.PI * 0.5);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: "#0F172A",
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    this.ballShadow = new THREE.Mesh(shadowGeom, shadowMat);
    this.ballShadow.position.y = 0.025;
    this.ballShadow.visible = false;
    this.group.add(this.ballShadow);
    parentGroup.add(this.group);

    // 2. Compile timeline events, chained actor moves, and ball ownership
    this.compiled = compilePlayTimeline(scene, actors);
  }

  reset(): void {
    this.elapsed = 0;
    this.prevPlayTime = -1;
    this.needsPoseReset = true;
    this.lastAppliedScoreKey = "";
    this.throwReleasePos.clear();
  }

  update(
    dt: number,
    globalElapsed: number,
    ctrl: SceneController,
    badgeEls: Record<string, HTMLDivElement | null>
  ): void {
    this.elapsed += dt;
    const duration = Math.max(0.1, this.scene.duration);
    const playTime = this.elapsed % duration;
    if (playTime < this.prevPlayTime || this.needsPoseReset) {
      this.throwReleasePos.clear();
      this.needsPoseReset = false;
      for (const a of ctrl.activeActors) {
        if (a.rig.role === "umpire") continue;
        setPawnPose(a.rig, a.rig.role === "catcher" ? "action" : "idle");
      }
    }
    this.prevPlayTime = playTime;
    ctrl.lastCyclePhase = playTime / duration;

    // 1. Update every non-umpire actor's position & base movement pose
    ctrl.activeActors.forEach((actor, idx) => {
      if (actor.rig.role === "umpire") return;
      updateActorMoves(this.compiled, actor, idx, playTime, globalElapsed, ctrl);
    });

    // 2. Overlay pitch, hit-transfer, pickup, throw, catcher pop-throw, and crisp tag actions
    updateActionPoses(this.compiled, ctrl.activeActors, playTime);

    // 3. Update airborne/bouncing/rolling ball, shadow, and actor hand/glove ball visibility
    updateBallFlight(this.compiled, ctrl.activeActors, playTime, {
      airBall: this.airBall,
      ballShadow: this.ballShadow,
      throwReleasePos: this.throwReleasePos,
      tmpA: this.tmpA,
      tmpB: this.tmpB,
      tmpPos: this.tmpPos,
    });

    // 4. Update umpire call & scoreboard state
    this.lastAppliedScoreKey = updateUmpireAndScoreboard(
      this.compiled,
      ctrl,
      playTime,
      badgeEls,
      this.lastAppliedScoreKey
    );

    // 5. Update live actor spotlights
    if (ctrl.highlightActorIds?.length) {
      const liveSpots: HighlightedSpot[] = [];
      ctrl.highlightActorIds.forEach((id) => {
        const a = ctrl.activeActors.find((act) => act.id === id);
        if (a && a.rig.root.visible) {
          const pos: Vec3 = [
            a.rig.root.position.x,
            a.rig.root.position.y,
            a.rig.root.position.z,
          ];
          if (ctrl.highlightActorByTeam) {
            const color =
              a.team === "defense"
                ? "#2563EB"
                : a.team === "offense"
                  ? "#E63946"
                  : "#111827";
            liveSpots.push({ position: pos, color });
          } else {
            liveSpots.push(pos);
          }
        }
      });
      ctrl.effects.setHighlightedSpots(liveSpots);
    }
  }
}
