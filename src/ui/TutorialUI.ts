import { TUTORIAL_STEPS, TutorialSystem } from '../systems/TutorialSystem';

export class TutorialUI {
  private el: HTMLElement;
  private titleEl: HTMLElement;
  private hintEl: HTMLElement;
  private stepEl: HTMLElement;

  constructor(
    root: HTMLElement,
    private readonly tutorial: TutorialSystem,
    private readonly onSkip: () => void
  ) {
    this.el = document.createElement('aside');
    this.el.className = 'pf-tutorial-card hidden';

    const header = document.createElement('div');
    header.className = 'pf-tutorial-header';

    this.stepEl = document.createElement('span');
    this.stepEl.className = 'pf-tutorial-step';

    const skipBtn = document.createElement('button');
    skipBtn.type = 'button';
    skipBtn.className = 'pf-btn-text';
    skipBtn.textContent = 'Skip Guide';
    skipBtn.addEventListener('click', () => {
      this.tutorial.skip();
      this.onSkip();
      this.render();
    });

    header.appendChild(this.stepEl);
    header.appendChild(skipBtn);

    this.titleEl = document.createElement('div');
    this.titleEl.className = 'pf-tutorial-title';

    this.hintEl = document.createElement('div');
    this.hintEl.className = 'pf-tutorial-hint';

    this.el.appendChild(header);
    this.el.appendChild(this.titleEl);
    this.el.appendChild(this.hintEl);
    root.appendChild(this.el);
  }

  render(visible = true): void {
    const step = this.tutorial.getCurrentStep();
    if (!visible || !step) {
      this.el.classList.add('hidden');
      return;
    }
    this.el.classList.remove('hidden');
    this.stepEl.textContent = `Guide ${this.tutorial.state.stepIndex + 1} / ${TUTORIAL_STEPS.length}`;
    this.titleEl.textContent = step.title;
    this.hintEl.textContent = step.hint;
  }
}
