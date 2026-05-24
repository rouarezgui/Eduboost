import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';

@Injectable({ providedIn: 'root' })
export class StudentApiService {
  constructor(private api: ApiService) {}

  getMe(): Observable<any> {
    return this.api.get('/students/me');
  }

  getStudents(): Observable<any[]> {
    return this.api.get('/students/');
  }

  deleteStudent(studentId: number): Observable<any> {
    return this.api.delete(`/students/${studentId}`);
  }

  getDashboard(): Observable<any> {
    return this.api.get('/students/me/dashboard');
  }

  getFullHistory(): Observable<any> {
    return this.api.get('/students/me/full-history');
  }

  getActivities(): Observable<any> {
    return this.api.get('/students/me/activities');
  }

  createActivity(data: { action: string; timestamp?: string }): Observable<any> {
    return this.api.post('/students/me/activities', data);
  }

  updateStudent(studentId: number, data: { username: string; email: string; password?: string }): Observable<any> {
    return this.api.put(`/students/${studentId}`, data);
  }

  getMyCourses(): Observable<any> {
    return this.api.get('/courses/me/courses');
  }

  enroll(courseId: number): Observable<any> {
    return this.api.post(`/students/enroll/${courseId}`, {});
  }

  getStudentRisk(studentId: number): Observable<any> {
    return this.api.get(`/risk/student/${studentId}`);
  }
}
