import { Component, OnInit, PLATFORM_ID, Inject, afterNextRender, ChangeDetectorRef } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { AuthService } from '../../core/services/auth';
import { CoursesApiService } from '../../core/services/courses-api.service';
import { StudentApiService } from '../../core/services/student-api.service';
import { ProgressApiService } from '../../core/services/progress-api.service';
import { catchError } from 'rxjs/operators';
import { forkJoin, of } from 'rxjs';

@Component({
  selector: 'app-admin-dash',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './admin-dash.html',
  styleUrls: ['./admin-dash.css']
})
export default class AdminDashComponent implements OnInit {
  userName = 'Admin';
  recentUsers: any[] = [];
  stats: any[] = [];
  private loaded = false;

  constructor(
    private auth: AuthService,
    private coursesApi: CoursesApiService,
    private studentApi: StudentApiService,
    private progressApi: ProgressApiService,
    private cdr: ChangeDetectorRef,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {
    afterNextRender(() => this.loadOnce());
    if (typeof window !== 'undefined') setTimeout(() => this.loadOnce(), 0);
  }

  ngOnInit(): void {
    this.loadOnce();
  }

  private loadOnce() {
    if (this.loaded || typeof window === 'undefined') return;
    this.loaded = true;
    const user = this.auth.getCurrentUser();
    if (user) this.userName = user.username || user.name || 'Admin';

    forkJoin({
      students: this.studentApi.getStudents().pipe(catchError(() => of([]))),
      courses: this.coursesApi.getCourses().pipe(catchError(() => of([]))),
      progress: this.progressApi.getAllProgress().pipe(catchError(() => of([]))),
    }).subscribe(({ students, courses, progress }) => {
      const avgProgress = progress.length
        ? Math.round(progress.reduce((sum: number, item: any) => sum + Number(item.score || 0), 0) / progress.length)
        : 0;
      const totalUsers = students.length + 1;

      this.stats = [
        { icon: 'users', color: 'blue', value: totalUsers, label: 'Total Users', sub: 'Admin + students', trend: '' },
        { icon: 'book', color: 'purple', value: courses.length, label: 'Total Courses', sub: 'Backend courses', trend: '' },
        { icon: 'graduation', color: 'green', value: students.length, label: 'Students', sub: 'Registered learners', trend: '' },
        { icon: 'chart', color: 'orange', value: avgProgress + '%', label: 'Avg Progress', sub: 'From backend progress', trend: '' },
      ];

      this.recentUsers = students.slice(-5).reverse().map((student: any) => ({
        id: student.id,
        name: student.username,
        email: student.email,
        role: 'student',
        avatar: (student.username || 'ST').slice(0, 2).toUpperCase(),
      }));
      this.cdr.detectChanges();
    });
  }
}
