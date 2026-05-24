import { Component, OnInit, PLATFORM_ID, Inject } from '@angular/core';
import { CommonModule, isPlatformBrowser, Location } from '@angular/common';
import { CoursesApiService } from '../../../core/services/courses-api.service';
import { StudentApiService } from '../../../core/services/student-api.service';
import { AuthService } from '../../../core/services/auth';
import { BackendAdapterService } from '../../../core/services/backend-adapter.service';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { catchError } from 'rxjs/operators';
import { forkJoin, of } from 'rxjs';

@Component({
  selector: 'app-course-list',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './course-list.html',
  styleUrls: ['./course-list.css']
})
export class CourseListComponent implements OnInit {
  courses: any[] = [];
  searchTerm = '';
  activeFilter = 'All';
  filters = ['All', 'Beginner', 'Intermediate', 'Advanced'];
  enrolling: Record<number, boolean> = {};
  enrollToast = '';
  enrollToastType = 'success';
  enrollTimer: any;
  loading = true;

  get filteredCourses() {
    let list = this.courses;
    if (this.activeFilter !== 'All') {
      list = list.filter(c => (c.difficulty || 'Beginner') === this.activeFilter);
    }
    const term = this.searchTerm?.toLowerCase()?.trim();
    if (term) {
      list = list.filter(c =>
        (c.title || '').toLowerCase().includes(term) ||
        (c.description || '').toLowerCase().includes(term) ||
        (c.category || '').toLowerCase().includes(term)
      );
    }
    return list;
  }

  constructor(
    private coursesApi: CoursesApiService,
    private studentApi: StudentApiService,
    private auth: AuthService,
    private adapter: BackendAdapterService,
    private location: Location,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {}

  ngOnInit() {
    if (!isPlatformBrowser(this.platformId)) return;

    this.coursesApi.getCourses().pipe(
      catchError(() => of([]))
    ).subscribe(apiCourses => {
      if (!apiCourses.length) {
        this.courses = [];
        this.loading = false;
        return;
      }

      forkJoin(apiCourses.map((course: any) =>
        this.coursesApi.getCourseChapters(course.id).pipe(catchError(() => of([])))
      )).subscribe((chapterGroups: any[]) => {
        this.courses = apiCourses.map((course: any, index: number) =>
          this.adapter.normalizeCourse({
            ...course,
            chapters: chapterGroups[index] || [],
          })
        );
        this.loading = false;
      });
    });
  }

  enroll(courseId: number) {
    const user = this.auth.getCurrentUser();
    if (!user) { this.showToast('Please log in to enroll.', 'danger'); return; }

    this.enrolling[courseId] = true;
    this.studentApi.enroll(courseId).pipe(
      catchError(err => {
        this.enrolling[courseId] = false;
        this.showToast(err?.error?.detail || 'Enrollment failed.', 'danger');
        return of(null);
      })
    ).subscribe(res => {
      this.enrolling[courseId] = false;
      if (res !== null) {
        this.showToast('Enrolled successfully.', 'success');
      }
    });
  }

  showToast(msg: string, type = 'success') {
    clearTimeout(this.enrollTimer);
    this.enrollToast = msg; this.enrollToastType = type;
    this.enrollTimer = setTimeout(() => this.enrollToast = '', 3000);
  }

  setFilter(f: string) { this.activeFilter = f; }
  clearFilters() { this.searchTerm = ''; this.activeFilter = 'All'; }
  levelClass(level: string) {
    if (level === 'Intermediate') return 'lv-blue';
    if (level === 'Advanced') return 'lv-orange';
    return 'lv-green';
  }
  goBack() { this.location.back(); }
}
