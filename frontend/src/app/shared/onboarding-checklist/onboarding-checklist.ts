import { Component, computed, inject } from '@angular/core';
import { Auth } from '../../core/auth';
import { Availability } from '../../core/availability';

interface Step {
  id: string;
  label: string;
  done: boolean;
  optional?: boolean;
  target: string; // id of the section to scroll to
  action: string;
}

@Component({
  selector: 'app-onboarding-checklist',
  styleUrl: './onboarding-checklist.css',
  templateUrl: './onboarding-checklist.html',
})
export class OnboardingChecklist {
  private auth = inject(Auth);
  private availability = inject(Availability);

  protected readonly steps = computed<Step[]>(() => {
    const user = this.auth.user();
    const skills = user?.skills ?? [];
    return [
      {
        id: 'teach',
        label: 'Ajoute une compétence que tu enseignes',
        done: skills.some((s) => s.type === 'teach'),
        target: 'section-teach',
        action: 'Ajouter',
      },
      {
        id: 'learn',
        label: 'Ajoute une compétence que tu cherches',
        done: skills.some((s) => s.type === 'learn'),
        target: 'section-learn',
        action: 'Ajouter',
      },
      {
        id: 'availability',
        label: 'Indique tes disponibilités',
        done: (this.availability.mineCount() ?? 0) > 0,
        target: 'section-availability',
        action: 'Définir',
      },
      {
        id: 'photo',
        label: 'Ajoute une photo de profil',
        optional: true,
        done: !!user?.avatarUrl,
        target: 'section-photo',
        action: 'Ajouter',
      },
    ];
  });

  protected readonly doneCount = computed(() => this.steps().filter((s) => s.done).length);
  protected readonly complete = computed(() => this.doneCount() === this.steps().length);
  /** Wait for both sources, otherwise every step would flash as "to do". */
  protected readonly ready = computed(
    () => this.auth.user() !== null && this.availability.mineCount() !== null,
  );

  protected go(targetId: string) {
    const el = document.getElementById(targetId);
    if (!el) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    el.querySelector<HTMLElement>('input:not([hidden]), select, textarea, button')?.focus({ preventScroll: true });
  }
}