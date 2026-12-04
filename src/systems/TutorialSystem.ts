import { TutorialState } from '../core/Types';

export interface TutorialStepSpec {
  id: string;
  title: string;
  hint: string;
  target: number;
}

export const TUTORIAL_STEPS: TutorialStepSpec[] = [
  {
    id: 'move',
    title: 'Explore & Jump',
    hint: 'Move with WASD or joystick. Press Space or Jump to hop 1-level ledges!',
    target: 1,
  },
  {
    id: 'gather_wood',
    title: 'Gather Timber',
    hint: 'Approach an Oak Tree and tap Action (or press E) to chop wood.',
    target: 2,
  },
  {
    id: 'gather_stone',
    title: 'Collect Stone & Fiber',
    hint: 'Mine a boulder or gather tall grass to collect stone and fiber.',
    target: 2,
  },
  {
    id: 'craft_tool',
    title: 'Craft a Frontier Tool',
    hint: 'Open Crafting and build a Stone Axe or Stone Pickaxe to gather 3× faster.',
    target: 1,
  },
  {
    id: 'survival_needs',
    title: 'Food & Hydration',
    hint: 'Eat berries from your hotbar or drink from nearby water to stay strong.',
    target: 1,
  },
  {
    id: 'build_campfire',
    title: 'Build a Campfire',
    hint: 'Craft a Campfire Kit, select it, tap Build, and place it before nightfall.',
    target: 1,
  },
  {
    id: 'prepare_night',
    title: 'Ready for Dusk',
    hint: 'Stay near your campfire at night, or craft a Torch and explore new biomes!',
    target: 1,
  },
];

export class TutorialSystem {
  public state: TutorialState = {
    active: true,
    completed: false,
    skipped: false,
    stepIndex: 0,
    stepProgress: 0,
  };

  loadState(state: TutorialState): void {
    this.state = { ...state };
  }

  restart(): void {
    this.state = {
      active: true,
      completed: false,
      skipped: false,
      stepIndex: 0,
      stepProgress: 0,
    };
  }

  skip(): void {
    this.state.active = false;
    this.state.skipped = true;
  }

  getCurrentStep(): TutorialStepSpec | null {
    if (!this.state.active || this.state.completed) return null;
    return TUTORIAL_STEPS[this.state.stepIndex] ?? null;
  }

  advanceIfStep(stepId: string, amount = 1): boolean {
    const cur = this.getCurrentStep();
    if (!cur || cur.id !== stepId) return false;

    this.state.stepProgress += amount;
    if (this.state.stepProgress >= cur.target) {
      this.state.stepIndex += 1;
      this.state.stepProgress = 0;
      if (this.state.stepIndex >= TUTORIAL_STEPS.length) {
        this.state.active = false;
        this.state.completed = true;
      }
      return true;
    }
    return false;
  }

  dismissCurrentStep(): void {
    const cur = this.getCurrentStep();
    if (!cur) return;
    this.advanceIfStep(cur.id, cur.target);
  }
}
