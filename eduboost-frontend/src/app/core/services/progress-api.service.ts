import { Injectable } from '@angular/core';
import { Observable, throwError } from 'rxjs';
import { ApiService } from './api.service';

interface ProgressInput {
  score?: number;
  time?: number;
  student_id?: number;
  course_id?: number;
  chapter_id?: number;
  video_id?: number;
  completed?: boolean;
}

@Injectable({ providedIn: 'root' })
export class ProgressApiService {
  constructor(private api: ApiService) {}

  createProgress(data: ProgressInput): Observable<any> {
    const studentId = data.student_id ?? this.getCurrentStudentId();

    if (!studentId) {
      return throwError(() => new Error('A student id is required to create progress.'));
    }

    return this.api.post('/progress/', {
      score: data.score ?? (data.completed ? 100 : 10),
      time: data.time ?? data.video_id ?? data.chapter_id ?? data.course_id ?? 0,
      student_id: studentId,
    });
  }

  getMyProgress(): Observable<any[]> {
    return this.api.get('/progress/me');
  }

  getAllProgress(): Observable<any[]> {
    return this.api.get('/progress/');
  }

  private getCurrentStudentId(): number | null {
    if (typeof window === 'undefined' || !window.localStorage) return null;

    const user = JSON.parse(localStorage.getItem('user') || 'null') as { id?: number } | null;
    return user?.id ?? null;
  }
}
