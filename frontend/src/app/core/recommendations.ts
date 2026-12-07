import { HttpClient, HttpParams } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { RecommendedUser, TopTeacher } from './models/api.models';

@Service()
export class Recommendations {
  private http = inject(HttpClient);

  forYou(limit = 5) {
    return this.http.get<RecommendedUser[]>('/api/recommendations/for-you', {
      params: new HttpParams().set('limit', limit),
    });
  }

  topTeachers(skillId: number, limit = 5) {
    return this.http.get<TopTeacher[]>('/api/recommendations/top-teachers', {
      params: new HttpParams().set('skill', skillId).set('limit', limit),
    });
  }
}