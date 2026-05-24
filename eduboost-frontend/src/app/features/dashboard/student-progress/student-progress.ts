import { Component, OnInit, Inject, PLATFORM_ID, afterNextRender } from '@angular/core';
import { isPlatformBrowser, CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { ProgressApiService } from '../../../core/services/progress-api.service';
import { QuizApiService } from '../../../core/services/quiz-api.service';
import { CoursesApiService } from '../../../core/services/courses-api.service';
import { BackendAdapterService } from '../../../core/services/backend-adapter.service';
import { StudentAnalyticsService, StudentAnalytics } from '../../../core/services/student-analytics.service';
import { catchError } from 'rxjs/operators';
import { forkJoin, of } from 'rxjs';

@Component({
  selector: 'app-student-progress',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './student-progress.html',
  styleUrls: ['./student-progress.css']
})
export class StudentProgressComponent implements OnInit {
  progressList: any[] = [];
  quizHistory: any[] = [];
  overallAnalytics: StudentAnalytics | null = null;
  avgScore = 0;
  avgProgress = 0;
  completedCount = 0;
  loading = true;
  private loaded = false;

  constructor(
    private progressApi: ProgressApiService,
    private quizApi: QuizApiService,
    private coursesApi: CoursesApiService,
    private adapter: BackendAdapterService,
    private analyticsService: StudentAnalyticsService,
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
      results: this.quizApi.getMyResults().pipe(catchError(() => of([]))),
      progress: this.progressApi.getMyProgress().pipe(catchError(() => of([]))),
    }).subscribe(({ results, progress }) => {
      this.overallAnalytics = this.analyticsService.calculate(results, progress);
      this.avgScore = this.overallAnalytics.score;
      this.avgProgress = this.overallAnalytics.progress;
      this.quizHistory = this.buildQuizHistory(results);

      this.coursesApi.getCourses().pipe(catchError(() => of(null))).subscribe(apiCourses => {
        const baseCourses = (apiCourses && apiCourses.length > 0)
          ? this.adapter.normalizeCourses(apiCourses)
          : [];

        if (!baseCourses.length) {
          this.progressList = [];
          this.loading = false;
          return;
        }

        forkJoin(baseCourses.map((course: any) =>
          this.coursesApi.getCourseChapters(course.id).pipe(catchError(() => of([])))
        )).subscribe((chapterGroups: any[]) => {
          const courses = baseCourses.map((course: any, index: number) => ({
            ...course,
            chapters: chapterGroups[index] || course.chapters || [],
          }));
          this.buildProgressList(courses, progress, results);
          this.loading = false;
        });
      });
    });
  }

  buildProgressList(courses: any[], apiProgress: any[], quizResults: any[]) {
    this.progressList = courses.map((c: any) => {
      const courseResults = quizResults.filter((result: any) => result.course_id === c.id);
      const chapterIds = new Set((c.chapters || []).map((chapter: any) => Number(chapter.id)));
      const courseProgress = apiProgress.filter((item: any) => chapterIds.has(Number(item.time)));
      const analytics = this.analyticsService.calculate(
        courseResults,
        courseProgress
      );
      const prog = analytics.progress;

      return {
        ...c,
        image: c.image || 'https://images.unsplash.com/photo-1501504905252-473c47e087f8?w=600&q=80',
        progress: prog,
        risk: analytics.risk,
        riskPercent: analytics.riskPercent,
        score: analytics.score,
        rec: analytics.recommendation,
      };
    });

    if (!this.overallAnalytics && this.progressList.length) {
      this.avgProgress = Math.round(this.progressList.reduce((s, p) => s + p.progress, 0) / this.progressList.length);
    }

    this.completedCount = this.progressList.filter(p => p.progress >= 100).length;
  }

  private buildQuizHistory(results: any[]): any[] {
    return results.map((result: any, index: number) => ({
      course: result.course_title || result.course?.title || 'Student quiz',
      quiz: result.quiz_title || result.quiz?.title || `Quiz #${result.quiz_id ?? index + 1}`,
      score: Math.round(Number(result.score || 0)),
      total: result.total_questions || 0,
      date: result.created_at ? new Date(result.created_at).toLocaleDateString('en-US') : '',
      passed: Number(result.score || 0) >= 70
    }));
  }

  getRiskColor(risk: string) { return risk === 'high' ? '#ef4444' : risk === 'medium' ? '#f59e0b' : '#10b981'; }
  getScoreColor(s: number) { return s >= 75 ? '#10b981' : s >= 50 ? '#f59e0b' : '#ef4444'; }
  goToCourse(id: number) { this.router.navigate(['/courses', id]); }
}
