import { HttpClient, HttpParams } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Skill, SkillCategory } from './models/api.models';

@Service()
export class Skills {
  private http = inject(HttpClient);

  search(q: string) {
    return this.http.get<Skill[]>('/api/skills', { params: new HttpParams().set('q', q) });
  }

  /** 201 when the skill is new, 200 when an equivalent one already existed. */
  create(name: string, category: SkillCategory) {
    return this.http.post<Skill>('/api/skills', { name, category }, { observe: 'response' });
  }
}