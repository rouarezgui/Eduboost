import { Component, OnInit, Inject, PLATFORM_ID, afterNextRender } from '@angular/core';
import { isPlatformBrowser, CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth';
import { StudentApiService } from '../../../core/services/student-api.service';
import { CoursesApiService } from '../../../core/services/courses-api.service';
import { BackendAdapterService } from '../../../core/services/backend-adapter.service';
import { catchError } from 'rxjs/operators';
import { of } from 'rxjs';

@Component({
  selector: 'app-student-home',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './student-home.html',
  styleUrls: ['./student-home.css']
})
export class StudentHomeComponent implements OnInit {
  user: any = null;
  greeting = 'Good morning';
  courses: any[] = [];
  progressList: any[] = [];
  recommendations: any[] = [];

  stats = [
    { label: 'Enrolled Courses', value: 0,    icon: 'book',    color: 'indigo', sub: '' },
    { label: 'Completed',        value: 0,    icon: 'check',   color: 'green',  sub: '' },
    { label: 'Quizzes Taken',    value: 0,    icon: 'quiz',    color: 'cyan',   sub: '' },
  ];

  recentActivity: any[] = [];
  continueCourses: any[] = [];
  dashboardData: any = null;
  loading = true;
  private loaded = false;

  constructor(
    private auth: AuthService,
    private studentApi: StudentApiService,
    private coursesApi: CoursesApiService,
    private adapter: BackendAdapterService,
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
    this.user = this.auth.getCurrentUser();
    const h = new Date().getHours();
    this.greeting = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';

    // Try to get dashboard from backend
    this.studentApi.getDashboard().pipe(
      catchError(() => of(null))
    ).subscribe(dashboard => {
      if (dashboard) {
        this.dashboardData = dashboard;
        this.loadFromDashboard(dashboard);
      } else {
        this.loadFromLocal();
      }
      this.loading = false;
    });

    // Load courses from backend
    this.coursesApi.getCourses().pipe(
      catchError(() => of(null))
    ).subscribe(apiCourses => {
      if (apiCourses && apiCourses.length > 0) {
        this.courses = this.adapter.normalizeCourses(apiCourses);
        this.buildProgressList(this.courses);
      } else {
        this.courses = [];
        this.buildProgressList(this.courses);
      }
    });
  }

  loadFromDashboard(dashboard: any) {
    if (dashboard.courses_enrolled !== undefined) {
      this.stats[0].value = dashboard.courses_enrolled || 0;
      this.stats[0].sub = `${dashboard.courses_enrolled} enrolled courses`;
    }
    if (dashboard.total_progress !== undefined) {
      this.stats[1].value = Math.floor((dashboard.total_progress || 0) / 100);
      this.stats[1].sub = `${Math.round(dashboard.total_progress || 0)} total progress points`;
    }
    if (dashboard.quizzes_taken !== undefined) {
      this.stats[2].value = dashboard.quizzes_taken || 0;
      this.stats[2].sub = `Average score ${Math.round(dashboard.average_score || 0)}%`;
    }
    if (dashboard.recent_activities) {
      this.recentActivity = dashboard.recent_activities.slice(0, 5).map((a: any) => ({
        label: a.description || a.activity || a.text,
        detail: a.detail || '',
        time: a.created_at || a.time || '',
        icon: a.type === 'quiz' ? 'quiz' : 'book',
        color: 'indigo'
      }));
    }
  }

  loadFromLocal() {
    this.courses = [];
    if (this.user) {
      this.stats[0].value = 0;
      this.stats[0].sub = 'No backend enrollments yet';
      this.stats[2].value = 0;
      this.stats[2].sub = 'No backend quiz results yet';
      const notifs = this.auth.getNotifications ? this.auth.getNotifications() : [];
      this.recentActivity = notifs.slice(0, 5).map((n: any) => ({
        label: n.text,
        detail: n.detail || '',
        time: n.time || '',
        icon: n.type === 'quiz' ? 'quiz' : 'book',
        color: n.color || 'indigo'
      }));
    }
  }

  buildProgressList(courses: any[]) {
    const dashboardProgress = this.dashboardData?.quizzes_taken
      ? Math.round(this.dashboardData.average_score || 0)
      : 0;

    this.progressList = courses.slice(0, 6).map(c => {
      const prog = dashboardProgress;
      return {
        course: c,
        progress: prog,
        chapters: c.chapters?.length || 0,
        quizzes: c.quizzes?.length || 0,
        risk: this.riskFor(prog),
        rec: this.recommendationFor(prog),
      };
    });
    this.continueCourses = this.progressList.filter(p => p.progress > 0 && p.progress < 100).slice(0, 3);
    this.recommendations = this.progressList.filter(p => p.progress < 80).map(p => ({ course: p.course, rec: p.rec, risk: p.risk })).slice(0, 3);
    this.stats[1].value = this.progressList.filter(p => p.progress === 100).length;
  }

  getRiskColor(risk: string) {
    return risk === 'high' ? 'var(--a6)' : risk === 'medium' ? 'var(--a5)' : 'var(--a4)';
  }

  private riskFor(progress: number): 'low' | 'medium' | 'high' {
    if (progress >= 75) return 'low';
    if (progress >= 40) return 'medium';
    return 'high';
  }

  private recommendationFor(progress: number): string {
    if (progress >= 75) return 'Keep going. You are ready for the next chapter.';
    if (progress >= 40) return 'Review the chapter and complete the next quiz.';
    return 'Start with the first chapter video, then try the quiz.';
  }

  goToCourse(id: number) { this.router.navigate(['/courses', id]); }
  goToProgress() { this.router.navigate(['/student/progress']); }
  goToCatalog() { this.router.navigate(['/catalog']); }
  goToCourses() { this.router.navigate(['/student/courses']); }
}
