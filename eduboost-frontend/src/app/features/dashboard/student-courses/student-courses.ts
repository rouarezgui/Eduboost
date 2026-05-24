import { Component, OnInit, Inject, PLATFORM_ID, afterNextRender } from '@angular/core';
import { isPlatformBrowser, CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../core/services/auth';
import { StudentApiService } from '../../../core/services/student-api.service';
import { CoursesApiService } from '../../../core/services/courses-api.service';
import { ProgressApiService } from '../../../core/services/progress-api.service';
import { BackendAdapterService } from '../../../core/services/backend-adapter.service';
import { StudentAnalyticsService } from '../../../core/services/student-analytics.service';
import { catchError } from 'rxjs/operators';
import { forkJoin, of } from 'rxjs';

@Component({
  selector: 'app-student-courses',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './student-courses.html',
  styleUrls: ['./student-courses.css']
})
export class StudentCoursesComponent implements OnInit {
  courses: any[] = [];
  filtered: any[] = [];
  search = '';
  filterLevel = 'all';
  toast = ''; toastType = 'success'; toastTimer: any;
  levels = ['all', 'Beginner', 'Intermediate', 'Advanced'];
  loading = true;
  private loaded = false;

  constructor(
    private auth: AuthService,
    private studentApi: StudentApiService,
    private coursesApi: CoursesApiService,
    private progressApi: ProgressApiService,
    private adapter: BackendAdapterService,
    private analytics: StudentAnalyticsService,
    private router: Router,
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
    forkJoin({
      enrolledCourses: this.studentApi.getMyCourses().pipe(catchError(() => of([]))),
      allCourses: this.coursesApi.getCourses().pipe(catchError(() => of([]))),
      progress: this.progressApi.getMyProgress().pipe(catchError(() => of([]))),
      quizzes: this.coursesApi.getQuizzes().pipe(catchError(() => of([]))),
    }).subscribe(({ enrolledCourses, allCourses, progress, quizzes }) => {
      const source = allCourses;
      const overallProgress = this.analytics.calculate([], progress).progress;
      const enrolledIds = new Set(enrolledCourses.map((course: any) => Number(course.id)));

      if (!source.length) {
        this.courses = [];
        this.filtered = [];
        this.loading = false;
        return;
      }

      forkJoin(source.map((course: any) =>
        this.coursesApi.getCourseChapters(course.id).pipe(catchError(() => of([])))
      )).subscribe((chapterGroups: any[]) => {
        this.courses = source.map((course: any, index: number) => {
          const chapters = chapterGroups[index] || [];
          const courseQuizzes = quizzes
            .filter((quiz: any) => chapters.some((chapter: any) => Number(chapter.id) === Number(quiz.chapter_id)))
            .map((quiz: any) => this.adapter.normalizeQuiz(quiz))
            .filter(Boolean);

          return this.adapter.normalizeCourse({
            ...course,
            chapters,
            quizzes: courseQuizzes,
            progress: overallProgress,
            enrolled: enrolledIds.has(Number(course.id)),
          });
        });

        this.loading = false;
        this.applyFilter();
      });
    });
  }

  applyFilter() {
    this.filtered = this.courses.filter(c => {
      const matchSearch = !this.search || c.title.toLowerCase().includes(this.search.toLowerCase());
      const matchLevel = this.filterLevel === 'all' || c.difficulty === this.filterLevel;
      return matchSearch && matchLevel;
    });
  }

  getLevelClass(level: string) {
    if (level === 'Intermediate') return 'lv-blue';
    if (level === 'Advanced') return 'lv-orange';
    return 'lv-green';
  }

  getStatusLabel(p: number) { return p === 0 ? 'Not started' : p === 100 ? 'Completed' : 'In progress'; }
  getStatusClass(p: number) { return p === 0 ? 'st-new' : p === 100 ? 'st-done' : 'st-progress'; }

  viewCourse(id: number) { this.router.navigate(['/courses', id]); }

  showToast(msg: string, type = 'success') {
    clearTimeout(this.toastTimer);
    this.toast = msg; this.toastType = type;
    this.toastTimer = setTimeout(() => this.toast = '', 3200);
  }

  resumeCourse(c: any) {
    const openCourse = () => {
      if (c.chapters?.length) {
        this.router.navigate(['/courses', c.id, 'chapters', c.chapters[0].id]);
      } else {
        this.viewCourse(c.id);
      }
      this.showToast(`Opening "${c.title}"`, 'info');
    };

    if (c.enrolled) {
      openCourse();
      return;
    }

    this.studentApi.enroll(c.id).pipe(catchError(err => {
      this.showToast(err?.error?.detail || 'Enrollment failed.', 'danger');
      return of(null);
    })).subscribe(result => {
      if (!result) return;
      c.enrolled = true;
      this.showToast('Enrolled successfully.', 'success');
      openCourse();
    });
  }
}
