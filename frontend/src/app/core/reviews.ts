import { HttpClient, HttpParams } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { CreateReviewRequest, PaginatedReviews, Review } from './models/api.models';

@Service()
export class Reviews {
  private http = inject(HttpClient);

  create(sessionId: number, body: CreateReviewRequest) {
    return this.http.post<Review>(`/api/sessions/${sessionId}/review`, body);
  }

  forUser(userId: number, page = 1, pageSize = 10) {
    const params = new HttpParams().set('page', page).set('pageSize', pageSize);
    return this.http.get<PaginatedReviews>(`/api/users/${userId}/reviews`, { params });
  }
}