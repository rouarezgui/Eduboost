import { Component, OnInit, PLATFORM_ID, Inject } from '@angular/core';
import { isPlatformBrowser, CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CoursesApiService } from '../../../core/services/courses-api.service';
import { catchError } from 'rxjs/operators';
import { of } from 'rxjs';

@Component({
  selector: 'app-admin-feedback',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-feedback.html',
  styleUrls: ['./admin-feedback.css']
})
export class AdminFeedbackComponent implements OnInit {
  courses: any[] = [];
  selectedCourseId: number | null = null;
  feedbacks: any[] = [];
  filter = '';
  deleteTarget: any = null;
  toast: { msg: string; type: string } | null = null;
  toastTimeout: any;

  constructor(
    private coursesApi: CoursesApiService,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {}

  ngOnInit() {
    if (!isPlatformBrowser(this.platformId)) return;
    this.coursesApi.getCourses().pipe(catchError(() => of([]))).subscribe(courses => {
      this.courses = courses;
      if (this.courses.length) {
        this.selectedCourseId = this.courses[0].id;
        this.loadFeedbacks();
      }
    });
  }

  loadFeedbacks() {
    if (this.selectedCourseId === null) return;
    this.feedbacks = JSON.parse(localStorage.getItem(`eduboost_feedback_${this.selectedCourseId}`) || '[]');
  }

  selectCourse(id: number) {
    this.selectedCourseId = id;
    this.loadFeedbacks();
  }

  get filteredFeedbacks() {
    const t = this.filter.toLowerCase().trim();
    if (!t) return this.feedbacks;
    return this.feedbacks.filter(f =>
      f.userName?.toLowerCase().includes(t) || f.comment?.toLowerCase().includes(t)
    );
  }

  get avgRating(): string {
    if (!this.feedbacks.length) return '—';
    const avg = this.feedbacks.reduce((s, f) => s + (f.rating || 0), 0) / this.feedbacks.length;
    return avg.toFixed(1);
  }

  stars(n: number): number[] { return Array(n).fill(0); }
  emptyStars(n: number): number[] { return Array(5 - n).fill(0); }

  confirmDelete(f: any) { this.deleteTarget = f; }
  cancelDelete() { this.deleteTarget = null; }

  deleteFeedback() {
    if (!this.deleteTarget || this.selectedCourseId === null) return;
    this.feedbacks = this.feedbacks.filter(item => item.id !== this.deleteTarget.id);
    localStorage.setItem(`eduboost_feedback_${this.selectedCourseId}`, JSON.stringify(this.feedbacks));
    this.deleteTarget = null;
    this.showToast('Feedback deleted', 'danger');
  }

  showToast(msg: string, type: string) {
    clearTimeout(this.toastTimeout);
    this.toast = { msg, type };
    this.toastTimeout = setTimeout(() => this.toast = null, 3000);
  }

  get selectedCourse() {
    return this.courses.find(c => c.id === this.selectedCourseId);
  }
}
