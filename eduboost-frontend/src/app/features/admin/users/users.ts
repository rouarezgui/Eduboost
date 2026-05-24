import { Component, OnInit, PLATFORM_ID, Inject, afterNextRender, ChangeDetectorRef } from '@angular/core';
import { isPlatformBrowser, CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../core/services/auth';
import { StudentApiService } from '../../../core/services/student-api.service';
import { catchError } from 'rxjs/operators';
import { of } from 'rxjs';

@Component({
  selector: 'app-admin-users',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './users.html',
  styleUrls: ['./users.css']
})
export class AdminUsersComponent implements OnInit {
  users: any[] = [];
  filter = '';
  showModal = false;
  isEdit = false;
  deleteTarget: any = null;
  toast: { msg: string; type: string } | null = null;
  toastTimeout: any;

  form: any = { name: '', email: '', password: '', role: 'student', phone: '' };
  editId: number | null = null;
  formError = '';
  private loaded = false;

  constructor(
    private auth: AuthService,
    private studentApi: StudentApiService,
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
    this.load();
  }

  load() {
    const current = this.auth.getCurrentUser();
    const adminUser = current?.role === 'admin'
      ? [{
          id: current.id,
          name: current.username || current.name || 'admin',
          email: current.email || 'admin@gmail.com',
          role: 'admin',
          avatar: 'AD',
          joinDate: '—',
          disabled: false,
          backendManaged: true,
        }]
      : [];

    this.studentApi.getStudents().pipe(catchError((err) => {
      return of([]);
    })).subscribe(students => {
      const backendStudents = students.map((student: any) => ({
        id: student.id,
        name: student.username,
        email: student.email,
        role: 'student',
        avatar: (student.username || 'ST').slice(0, 2).toUpperCase(),
        joinDate: '—',
        disabled: false,
        progress: student.progress,
        risk: student.risk,
        backendManaged: true,
      }));

      const localUsers = this.auth.listUsers();
      this.users = [...adminUser, ...(backendStudents.length ? backendStudents : localUsers)];
      this.cdr.detectChanges();
    });
  }

  get filteredUsers() {
    const term = this.filter.toLowerCase().trim();
    if (!term) return this.users;
    return this.users.filter(u =>
      u.name.toLowerCase().includes(term) ||
      u.email.toLowerCase().includes(term) ||
      u.role.toLowerCase().includes(term)
    );
  }

  openCreate() {
    this.isEdit = false;
    this.form = { name: '', email: '', password: '', role: 'student', phone: '' };
    this.formError = '';
    this.showModal = true;
  }

  openEdit(u: any) {
    if (u.role === 'admin') {
      this.showToast('The default admin account is fixed.', 'info');
      return;
    }

    this.isEdit = true;
    this.editId = u.id;
    this.form = { name: u.name, email: u.email, password: '', role: u.role, phone: u.phone || '' };
    this.formError = '';
    this.showModal = true;
  }

  closeModal() { this.showModal = false; this.formError = ''; }

  saveUser() {
    if (!this.form.name.trim() || !this.form.email.trim()) { this.formError = 'Name and email are required.'; return; }
    if (!this.isEdit && !this.form.password.trim()) { this.formError = 'Password is required for new users.'; return; }
    try {
      if (this.isEdit) {
        const payload: { username: string; email: string; password?: string } = {
          username: this.form.name.trim(),
          email: this.form.email.trim().toLowerCase(),
        };
        if (this.form.password.trim()) payload.password = this.form.password;
        this.studentApi.updateStudent(this.editId!, payload).pipe(catchError(err => {
          this.formError = err?.error?.detail || 'User update failed.';
          return of(null);
        })).subscribe(result => {
          if (!result) return;
          this.showToast('User updated successfully', 'success');
          this.load();
          this.closeModal();
        });
        return;
      } else {
        this.auth.registerApi({
          username: this.form.name.trim(),
          email: this.form.email.trim().toLowerCase(),
          password: this.form.password
        }).pipe(catchError(err => {
          this.formError = err?.error?.detail || 'User creation failed.';
          return of(null);
        })).subscribe(result => {
          if (!result) return;
          this.showToast('Student created successfully', 'success');
          this.load();
          this.closeModal();
        });
        return;
      }
      this.load(); this.closeModal();
    } catch (e: any) { this.formError = e.message; }
  }

  confirmDelete(u: any) { this.deleteTarget = u; }
  cancelDelete() { this.deleteTarget = null; }

  deleteUser() {
    if (!this.deleteTarget) return;
    const target = this.deleteTarget;

    if (target.role === 'admin') {
      this.showToast('The default admin account cannot be deleted.', 'danger');
      this.deleteTarget = null;
      return;
    }

    this.studentApi.deleteStudent(target.id).pipe(catchError(err => {
      this.showToast(err?.error?.detail || 'Delete failed.', 'danger');
      return of(null);
    })).subscribe(result => {
      if (!result) return;
      this.deleteTarget = null;
      this.load();
      this.showToast('Student deleted', 'danger');
    });
  }

  showToast(msg: string, type: string) {
    clearTimeout(this.toastTimeout);
    this.toast = { msg, type };
    this.toastTimeout = setTimeout(() => this.toast = null, 3000);
  }

  get totalCount() { return this.users.length; }
  get activeCount() { return this.users.filter(u => !u.disabled).length; }
  get adminCount() { return this.users.filter(u => u.role === 'admin').length; }
  get studentCount() { return this.users.filter(u => u.role === 'student').length; }
}
