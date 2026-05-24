import { Component, OnInit, PLATFORM_ID, Inject, afterNextRender, ChangeDetectorRef } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../core/services/auth';
import { CoursesApiService } from '../../../core/services/courses-api.service';
import { StudentApiService } from '../../../core/services/student-api.service';
import { ProgressApiService } from '../../../core/services/progress-api.service';
import { BackendAdapterService } from '../../../core/services/backend-adapter.service';
import { catchError } from 'rxjs/operators';
import { forkJoin, of } from 'rxjs';

@Component({
  selector: 'app-course-detail',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './course-detail.html',
  styleUrls: ['./course-detail.css']
})
export class CourseDetailComponent implements OnInit {
  course: any = null;
  currentUser: any = null;
  enrolling = false;
  loading = true;

  feedbacks: any[] = [];
  showFeedbackModal = false;
  feedbackForm = { rating: 0, comment: '' };
  feedbackHover = 0;
  feedbackError = '';
  feedbackToast: string | null = null;
  toastTimer: any;
  userFeedback: any = null;

  activeTab: 'chapters' | 'quizzes' | 'feedback' = 'chapters';
  private loaded = false;

  constructor(
    private route: ActivatedRoute,
    private auth: AuthService,
    private coursesApi: CoursesApiService,
    private studentApi: StudentApiService,
    private progressApi: ProgressApiService,
    private adapter: BackendAdapterService,
    private location: Location,
    private cdr: ChangeDetectorRef,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {
    afterNextRender(() => this.loadOnce());
    if (typeof window !== 'undefined') setTimeout(() => this.loadOnce(), 0);
  }

  ngOnInit() {
    this.loadOnce();
  }

  private loadOnce() {
    if (this.loaded || typeof window === 'undefined') return;
    this.loaded = true;
    const id = Number(this.route.snapshot.params['id']);
    this.currentUser = this.auth.getCurrentUser();

    forkJoin({
      courses: this.coursesApi.getCourses().pipe(catchError(() => of([]))),
      chapters: this.coursesApi.getCourseChapters(id).pipe(catchError(() => of([]))),
      quizzes: this.coursesApi.getQuizzes().pipe(catchError(() => of([]))),
    }).subscribe(({ courses, chapters, quizzes }) => {
      const backendCourse = courses.find((course: any) => course.id === id);

      if (!backendCourse) {
        this.course = null;
        this.loading = false;
        this.cdr.detectChanges();
        return;
      }

      const playableQuizzes = quizzes
        .filter((quiz: any) => chapters.some((chapter: any) => Number(chapter.id) === Number(quiz.chapter_id)))
        .map((quiz: any) => this.adapter.normalizeQuiz(quiz))
        .filter(Boolean);

      this.course = this.adapter.normalizeCourse({
        ...backendCourse,
        id,
        chapters,
        quizzes: playableQuizzes,
      });

      this.loadFeedbacks();
      this.loading = false;
      this.cdr.detectChanges();
    });
  }

  enrollInCourse() {
    if (!this.currentUser) { this.showToast('Please log in to enroll.'); return; }
    this.enrolling = true;
    this.studentApi.enroll(this.course.id).pipe(
      catchError(err => {
        this.enrolling = false;
        this.showToast(err?.error?.detail || 'Enrollment failed.');
        return of(null);
      })
    ).subscribe(res => {
      this.enrolling = false;
      if (res !== null) this.showToast('Enrolled successfully.');
    });
  }

  trackChapterProgress(chapterId: number) {
    this.progressApi.createProgress({ course_id: this.course.id, chapter_id: chapterId, completed: true })
      .pipe(catchError(() => of(null)))
      .subscribe();
  }

  loadFeedbacks() {
    if (typeof window === 'undefined' || !this.course) return;
    const key = `eduboost_feedback_${this.course.id}`;
    this.feedbacks = JSON.parse(window.localStorage?.getItem(key) || '[]');
    if (this.currentUser) {
      this.userFeedback = this.feedbacks.find((f: any) => f.userId === this.currentUser.id) || null;
    }
  }

  saveFeedbacks() {
    if (typeof window === 'undefined' || !this.course) return;
    window.localStorage?.setItem(`eduboost_feedback_${this.course.id}`, JSON.stringify(this.feedbacks));
  }

  openFeedback() {
    this.feedbackForm = { rating: 0, comment: '' };
    this.feedbackError = '';
    this.feedbackHover = 0;
    this.showFeedbackModal = true;
  }

  closeFeedback() { this.showFeedbackModal = false; }
  setRating(n: number) { this.feedbackForm.rating = n; }
  setHover(n: number) { this.feedbackHover = n; }

  submitFeedback() {
    if (!this.feedbackForm.rating) { this.feedbackError = 'Please select a rating.'; return; }
    if (!this.feedbackForm.comment.trim()) { this.feedbackError = 'Please write a comment.'; return; }
    const now = new Date();
    const timeStr = now.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
    const userId = this.currentUser?.id || 0;
    const userName = this.currentUser?.name || 'Anonyme';
    const avatar = this.currentUser?.avatar || userName[0]?.toUpperCase() || 'U';
    const fb = { id: Date.now(), userId, userName, avatar, rating: this.feedbackForm.rating, comment: this.feedbackForm.comment, createdAt: timeStr };
    this.feedbacks.unshift(fb);
    this.userFeedback = fb;
    this.saveFeedbacks();
    this.closeFeedback();
    this.showToast('Review submitted. Thank you.');
  }

  deleteFeedback(fb: any) {
    this.feedbacks = this.feedbacks.filter((f: any) => f.id !== fb.id);
    if (this.currentUser?.id === fb.userId) this.userFeedback = null;
    this.saveFeedbacks();
    this.showToast('Review deleted.');
  }

  showToast(msg: string) {
    clearTimeout(this.toastTimer);
    this.feedbackToast = msg;
    this.toastTimer = setTimeout(() => this.feedbackToast = null, 3200);
  }

  get avgRating(): number {
    if (!this.feedbacks.length) return 0;
    return Math.round(this.feedbacks.reduce((s: number, f: any) => s + f.rating, 0) / this.feedbacks.length * 10) / 10;
  }

  get stars() { return [1, 2, 3, 4, 5]; }
  starClass(n: number, rating: number) { return n <= rating ? 'star-filled' : 'star-empty'; }
  goBack() { this.location.back(); }
  getRatingLabel(n: number): string { return ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'][n] || ''; }
  getLevelClass(level: string) {
    if (level === 'Intermediate') return 'lv-blue';
    if (level === 'Advanced') return 'lv-orange';
    return 'lv-green';
  }
}
