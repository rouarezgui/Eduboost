import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';

@Injectable({ providedIn: 'root' })
export class CoursesApiService {
  constructor(private api: ApiService) {}

  getCourses(): Observable<any[]> {
    return this.api.get('/courses/?limit=1000');
  }

  createCourse(data: { title: string; difficulty: string; price: number }): Observable<any> {
    return this.api.post('/courses/', data);
  }

  updateCourse(courseId: number, data: { title: string; difficulty: string; price: number }): Observable<any> {
    return this.api.put(`/courses/${courseId}`, data);
  }

  deleteCourse(courseId: number): Observable<any> {
    return this.api.delete(`/courses/${courseId}`);
  }

  searchCourses(query: string): Observable<any[]> {
    return this.api.get(`/courses/search?query=${encodeURIComponent(query)}`);
  }

  getCourseChapters(courseId: number): Observable<any[]> {
    return this.api.get(`/courses/${courseId}/chapters`);
  }

  createChapter(data: { title: string; content: string; course_id: number }): Observable<any> {
    return this.api.post('/chapters/', data);
  }

  updateChapter(chapterId: number, data: { title: string; content: string; course_id: number }): Observable<any> {
    return this.api.put(`/chapters/${chapterId}`, data);
  }

  deleteChapter(chapterId: number): Observable<any> {
    return this.api.delete(`/chapters/${chapterId}`);
  }

  getChapterVideos(chapterId: number): Observable<any[]> {
    return this.api.get(`/chapters/${chapterId}/videos`);
  }

  createVideo(data: { title: string; url: string; duration: number; order: number; chapter_id: number }): Observable<any> {
    return this.api.post('/videos/', data);
  }

  updateVideo(videoId: number, data: { title: string; url: string; duration: number; order: number; chapter_id: number }): Observable<any> {
    return this.api.put(`/videos/${videoId}`, data);
  }

  deleteVideo(videoId: number): Observable<any> {
    return this.api.delete(`/videos/${videoId}`);
  }

  getChapterQuiz(chapterId: number): Observable<any> {
    return this.api.get(`/chapters/${chapterId}/quiz`);
  }

  getQuizzes(): Observable<any[]> {
    return this.api.get('/quiz/?limit=1000');
  }

  createQuiz(data: { questions: string; level: string; chapter_id: number }): Observable<any> {
    return this.api.post('/quiz/', data);
  }

  updateQuiz(quizId: number, data: { questions: string; level: string; chapter_id: number }): Observable<any> {
    return this.api.put(`/quiz/${quizId}`, data);
  }

  deleteQuiz(quizId: number): Observable<any> {
    return this.api.delete(`/quiz/${quizId}`);
  }

  getVideoById(videoId: number): Observable<any> {
    return this.api.get(`/videos/${videoId}`);
  }
}
