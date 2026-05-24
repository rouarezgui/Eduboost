import { Component, PLATFORM_ID, Inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule, isPlatformBrowser, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AuthService } from '../../core/services/auth';
import { QuizApiService } from '../../core/services/quiz-api.service';
import { StudentAnalyticsService, StudentAnalytics } from '../../core/services/student-analytics.service';
import { BackendAdapterService } from '../../core/services/backend-adapter.service';
import { catchError } from 'rxjs/operators';
import { of } from 'rxjs';

@Component({
  selector: 'app-quiz',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './quiz.html',
  styleUrls: ['./quiz.css']
})
export class QuizComponent implements OnInit {
  quiz: any = null;
  courseId = 0;
  answers: (number | null)[] = [];
  score: number | null = null;
  correctCount = 0;
  submitting = false;
  analytics: StudentAnalytics | null = null;
  saveMessage = '';
  loading = true;

  constructor(
    private route: ActivatedRoute,
    private auth: AuthService,
    private quizApi: QuizApiService,
    private analyticsService: StudentAnalyticsService,
    private adapter: BackendAdapterService,
    private location: Location,
    private cdr: ChangeDetectorRef,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {
    const cId = Number(this.route.snapshot.params['courseId']);
    this.courseId = cId;
  }

  ngOnInit() {
    if (typeof window === 'undefined') return;
    const qId = Number(this.route.snapshot.params['quizId']);
    this.loading = true;

    this.quizApi.getQuizzes().pipe(catchError(() => of([]))).subscribe(quizzes => {
      const backendQuiz = quizzes.find((quiz: any) => Number(quiz.id) === qId);
      const normalized = backendQuiz ? this.adapter.normalizeQuiz(backendQuiz) : null;

      if (normalized) {
        this.quiz = normalized;
        this.answers = new Array(this.quiz.questions?.length || 0).fill(null);
      }
      this.loading = false;
      this.cdr.detectChanges();
    });
  }

  submit() {
    if (!this.quiz?.questions?.length) return;
    this.submitting = true;
    let correct = 0;
    for (let i = 0; i < this.quiz.questions.length; i++) {
      if (this.answers[i] == this.quiz.questions[i].correct) correct++;
    }
    this.correctCount = correct;
    const percent = Math.round((correct / this.quiz.questions.length) * 100);
    const errors = this.quiz.questions.length - correct;
    this.score = percent;
    this.analytics = this.analyticsService.calculate([
      { score: percent, errors }
    ]);
    this.saveMessage = '';

    if (isPlatformBrowser(this.platformId)) {
      const user = this.auth.getCurrentUser();
      if (!user?.id) {
        this.submitting = false;
        this.saveMessage = 'Result calculated locally. Log in to sync it with your account.';
        return;
      }

      this.quizApi.submitResult({
          quiz_id: this.quiz.id,
          score: percent,
          errors,
          student_id: user.id
        }).pipe(catchError(() => of(null))).subscribe(resultSaved => {
        this.submitting = false;
        const backendAnalytics = resultSaved?.analytics;
        if (backendAnalytics) {
          const localAnalytics = this.analytics!;
          this.analytics = {
            score: percent,
            progress: Math.round(backendAnalytics.chapterProgress ?? backendAnalytics.progress ?? localAnalytics.progress),
            risk: backendAnalytics.chapterRiskLevel ?? backendAnalytics.riskLevel ?? localAnalytics.risk,
            riskPercent: Math.round(backendAnalytics.riskPercent ?? localAnalytics.riskPercent),
            recommendation: backendAnalytics.chapterRecommendation ?? backendAnalytics.recommendation ?? localAnalytics.recommendation,
            quizzesTaken: localAnalytics.quizzesTaken,
            totalErrors: localAnalytics.totalErrors,
          };
        }
        this.saveMessage = resultSaved
          ? 'Score, progress, risk, and recommendation were calculated automatically for this chapter.'
          : 'Result calculated. Backend sync was skipped by the API.';
      });
    } else {
      this.submitting = false;
    }
  }

  answeredCount(): number {
    return this.answers.filter(a => a !== null && a !== undefined).length;
  }

  reset() {
    this.answers = new Array(this.quiz?.questions?.length || 0).fill(null);
    this.score = null;
    this.correctCount = 0;
    this.analytics = null;
    this.saveMessage = '';
    this.submitting = false;
  }

  goBack() { this.location.back(); }
}
