import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, Injector, afterNextRender, computed, inject, input, model, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, debounceTime, distinctUntilChanged, map, of, switchMap, tap } from 'rxjs';
import { CATEGORY_LABELS, LEVEL_LABELS, MODE_LABELS } from '../../core/labels';
import { ApiError, Skill, SkillCategory, SkillLevel, SkillMode, UserSkill } from '../../core/models/api.models';
import { cleanSkillName, normalizeName, skillNameError } from '../../core/skill-name';
import { Skills } from '../../core/skills';

@Component({
  selector: 'app-skill-editor',
  styleUrl: './skill-editor.css',
  templateUrl: './skill-editor.html',
})
export class SkillEditor {
  private skillsApi = inject(Skills);
  private injector = inject(Injector);
  private categorySelect = viewChild<ElementRef<HTMLSelectElement>>('categorySelect');

  readonly type = input.required<'teach' | 'learn'>();
  readonly title = input.required<string>();
  readonly hint = input('');
  readonly skills = model.required<UserSkill[]>();

  protected readonly categoryLabels = CATEGORY_LABELS;
  protected readonly categories = Object.entries(CATEGORY_LABELS) as [SkillCategory, string][];
  protected readonly levelLabels = LEVEL_LABELS;
  protected readonly modeLabels = MODE_LABELS;
  protected readonly levels = Object.keys(LEVEL_LABELS) as SkillLevel[];
  protected readonly modes = Object.keys(MODE_LABELS) as SkillMode[];

  // Search
  protected readonly draft = signal('');
  protected readonly open = signal(false);
  protected readonly searching = signal(false);
  private readonly found = signal<Skill[]>([]);
  private readonly searchedFor = signal('');

  // Creation of a new skill
  protected readonly creating = signal(false);
  protected readonly newName = signal('');
  protected readonly newCategory = signal<SkillCategory | ''>('');
  protected readonly creatingBusy = signal(false);
  protected readonly createError = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);

  // Hide skills that are already in the list
  protected readonly suggestions = computed(() => {
    const taken = new Set(this.skills().map((s) => s.skillId));
    return this.found()
      .filter((s) => !taken.has(s.id))
      .slice(0, 6);
  });

  protected readonly cleanDraft = computed(() => cleanSkillName(this.draft()));

  /** Offer "Ajouter" only for a valid name that matches nothing in the catalogue, once the search has answered. */
  protected readonly canCreate = computed(() => {
    const text = this.draft().trim();
    if (text.length < 2 || this.searching() || this.searchedFor() !== text) return false;
    if (skillNameError(text) !== null) return false;
    const key = normalizeName(text);
    return !this.found().some((s) => normalizeName(s.name) === key);
  });

  protected readonly nameError = computed(() =>
    this.newName().length === 0 ? null : skillNameError(this.newName()),
  );
  protected readonly canSubmit = computed(
    () => !this.creatingBusy() && skillNameError(this.newName()) === null && this.newCategory() !== '',
  );

  constructor() {
    toObservable(this.draft)
      .pipe(
        map((text) => text.trim()),
        distinctUntilChanged(),
        debounceTime(250),
        tap((text) => this.searching.set(text.length >= 2)),
        switchMap((text) =>
          (text.length < 2 ? of([] as Skill[]) : this.skillsApi.search(text)).pipe(
            catchError(() => of([] as Skill[])),
            map((list) => ({ text, list })),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe(({ text, list }) => {
        this.found.set(list);
        this.searchedFor.set(text);
        this.searching.set(false);
      });
  }

  // ---- Search box ----

  protected onType(value: string) {
    this.draft.set(value);
    this.open.set(true);
    this.notice.set(null);
  }

  /** Enter picks the first suggestion, or starts the creation. It never submits the profile form around this editor. */
  protected onEnter(event: Event) {
    event.preventDefault();
    const first = this.suggestions()[0];
    if (first) this.add(first);
    else if (this.canCreate()) this.startCreate();
  }

  protected add(skill: Skill) {
    if (this.skills().some((s) => s.skillId === skill.id)) {
      this.notice.set(`« ${skill.name} » est déjà dans ta liste.`);
    } else {
      this.skills.update((list) => [
        ...list,
        { skillId: skill.id, type: this.type(), level: 'beginner', mode: 'both', skill },
      ]);
    }
    this.draft.set('');
    this.open.set(false);
  }

  // ---- New skill ----

  protected startCreate() {
    this.newName.set(this.cleanDraft());
    this.newCategory.set('');
    this.createError.set(null);
    this.notice.set(null);
    this.creating.set(true);
    this.open.set(false);
    afterNextRender(() => this.categorySelect()?.nativeElement.focus(), { injector: this.injector });
  }

  protected cancelCreate() {
    this.creating.set(false);
    this.createError.set(null);
  }

  protected create() {
    if (!this.canSubmit()) return;
    this.creatingBusy.set(true);
    this.createError.set(null);

    this.skillsApi.create(cleanSkillName(this.newName()), this.newCategory() as SkillCategory).subscribe({
      next: (res) => {
        const skill = res.body;
        this.creatingBusy.set(false);
        if (!skill) return;
        this.creating.set(false);
        this.add(skill);
        this.notice.set(
          res.status === 200
            ? `« ${skill.name} » existait déjà (catégorie ${CATEGORY_LABELS[skill.category]}) : elle a été ajoutée à ta liste.`
            : `« ${skill.name} » a été ajoutée au catalogue et à ta liste.`,
        );
      },
      error: (err: HttpErrorResponse) => {
        const api = err.error as ApiError | null;
        this.createError.set(
          err.status === 429
            ? 'Tu as atteint la limite de 10 compétences créées par jour. Choisis une compétence existante ou réessaie demain.'
            : (api?.details?.map((d) => d.message).join(' · ') ||
                api?.message ||
                'Impossible de créer la compétence pour le moment.'),
        );
        this.creatingBusy.set(false);
      },
    });
  }

  // ---- Rows ----

  protected remove(skillId: number) {
    this.skills.update((list) => list.filter((s) => s.skillId !== skillId));
  }

  protected setLevel(skillId: number, level: SkillLevel) {
    this.skills.update((list) => list.map((s) => (s.skillId === skillId ? { ...s, level } : s)));
  }

  protected setMode(skillId: number, mode: SkillMode) {
    this.skills.update((list) => list.map((s) => (s.skillId === skillId ? { ...s, mode } : s)));
  }
}