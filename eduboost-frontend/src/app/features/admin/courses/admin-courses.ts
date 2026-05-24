import { Component, OnInit, PLATFORM_ID, Inject, afterNextRender, ChangeDetectorRef } from '@angular/core';
import { isPlatformBrowser, CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { CoursesApiService } from '../../../core/services/courses-api.service';
import { BackendAdapterService } from '../../../core/services/backend-adapter.service';
import { catchError } from 'rxjs/operators';
import { forkJoin, of } from 'rxjs';

@Component({
  selector: 'app-admin-courses',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './admin-courses.html',
  styleUrls: ['./admin-courses.css']
})
export class AdminCoursesComponent implements OnInit {
  courses: any[] = [];
  filter = '';
  showModal = false;
  isEdit = false;
  deleteTarget: any = null;
  toast: { msg: string; type: string } | null = null;
  toastTimeout: any;
  editId: number | null = null;
  formError = '';
  private loaded = false;

  // Course form
  form: any = { title: '', description: '', difficulty: 'Beginner', category: '', duration: '', image: '', price: 0 };
  difficulties = ['Beginner', 'Intermediate', 'Advanced'];
  categories = ['Mathematics', 'Programming', 'Design', 'Data Science', 'Languages', 'Marketing', 'General'];

  // View state: 'courses' | 'chapters' | 'videos' | 'quizzes'
  view: 'courses' | 'chapters' | 'videos' | 'quizzes' = 'courses';
  selectedCourse: any = null;
  selectedChapter: any = null;

  // Chapter modal
  showChapterModal = false;
  isEditChapter = false;
  editChapterId: number | null = null;
  chapterForm: any = { title: '', content: '' };
  deleteChapterTarget: any = null;

  // Video modal
  showVideoModal = false;
  isEditVideo = false;
  editVideoId: number | null = null;
  videoForm: any = { title: '', url: '', duration: 0, order: 1 };
  deleteVideoTarget: any = null;

  // Quiz modal
  showQuizModal = false;
  isEditQuiz = false;
  editQuizId: number | null = null;
  quizForm: any = { title: '', level: 'Beginner', chapter_id: null, questions: [] };
  deleteQuizTarget: any = null;
  newQuestion: any = { q: '', a: ['', '', '', ''], correct: 0 };

  constructor(
    private coursesApi: CoursesApiService,
    private adapter: BackendAdapterService,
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
    this.coursesApi.getCourses().pipe(catchError(() => of([]))).subscribe(courses => {
      this.courses = this.adapter.normalizeCourses(courses);
      this.cdr.detectChanges();
    });
  }

  get filteredCourses() {
    const term = this.filter.toLowerCase().trim();
    if (!term) return this.courses;
    return this.courses.filter(c =>
      c.title.toLowerCase().includes(term) ||
      (c.category || '').toLowerCase().includes(term) ||
      (c.difficulty || c.level || '').toLowerCase().includes(term)
    );
  }

  // ── Course CRUD ──
  openCreate() {
    this.isEdit = false;
    this.form = { title: '', description: '', difficulty: 'Beginner', category: 'General', duration: '4h', image: '', price: 0 };
    this.formError = '';
    this.showModal = true;
  }

  openEdit(c: any) {
    this.isEdit = true;
    this.editId = c.id;
    this.form = { title: c.title, description: c.description || '', difficulty: c.difficulty || c.level || 'Beginner', category: c.category || '', duration: c.duration || '', image: c.image || '', price: c.price || 0 };
    this.formError = '';
    this.showModal = true;
  }

  closeModal() { this.showModal = false; this.formError = ''; }

  saveCourse() {
    if (!this.form.title.trim()) { this.formError = 'Title is required.'; return; }
    const payload = {
      title: this.form.title,
      difficulty: this.form.difficulty,
      price: Number(this.form.price || 0),
    };
    if (this.isEdit) {
      this.coursesApi.updateCourse(this.editId!, payload).pipe(catchError(err => {
        this.formError = err?.error?.detail || 'Course update failed.';
        return of(null);
      })).subscribe(result => {
        if (!result) return;
        this.showToast('Course updated successfully', 'success');
        this.load();
        this.closeModal();
      });
    } else {
      this.coursesApi.createCourse(payload).pipe(catchError(err => {
        this.formError = err?.error?.detail || 'Course creation failed.';
        return of(null);
      })).subscribe(newCourse => {
        if (!newCourse) return;
        const enriched = this.adapter.normalizeCourse(newCourse);
        this.showToast('Course created. Now add chapters.', 'success');
        this.load();
        this.closeModal();
        this.openChaptersView(enriched);
      });
    }
  }

  confirmDelete(c: any) { this.deleteTarget = c; }
  cancelDelete() { this.deleteTarget = null; }

  deleteCourse() {
    if (!this.deleteTarget) return;
    this.coursesApi.deleteCourse(this.deleteTarget.id).pipe(catchError(err => {
      this.showToast(err?.error?.detail || 'Course delete failed.', 'danger');
      return of(null);
    })).subscribe(result => {
      if (!result) return;
      this.deleteTarget = null;
      this.load();
      this.showToast('Course deleted', 'danger');
    });
  }

  // ── Navigate to sub-views ──
  openChaptersView(c: any) {
    this.selectedCourse = c;
    this.view = 'chapters';
    this.refreshSelectedCourse();
  }

  openVideosView(chapter: any) {
    this.selectedChapter = chapter;
    this.view = 'videos';
    this.refreshSelectedChapterVideos();
  }

  openQuizzesView(c: any) {
    this.selectedCourse = c;
    this.view = 'quizzes';
    this.refreshSelectedCourse();
  }

  backToCourses() { this.view = 'courses'; this.selectedCourse = null; this.selectedChapter = null; this.load(); }
  backToChapters() { this.view = 'chapters'; this.selectedChapter = null; this.refreshSelectedCourse(); }
  backToCoursesFromQuiz() { this.view = 'courses'; this.selectedCourse = null; this.load(); }

  // ── Chapter CRUD ──
  get chapters(): any[] { return this.selectedCourse?.chapters || []; }

  private refreshSelectedCourse() {
    if (!this.selectedCourse?.id) return;

    forkJoin({
      chapters: this.coursesApi.getCourseChapters(this.selectedCourse.id).pipe(catchError(() => of([]))),
      quizzes: this.coursesApi.getQuizzes().pipe(catchError(() => of([]))),
    }).subscribe(({ chapters, quizzes }) => {
      const normalizedQuizzes = quizzes
        .filter((quiz: any) => chapters.some((chapter: any) => chapter.id === quiz.chapter_id))
        .map((quiz: any) => this.adapter.normalizeQuiz(quiz))
        .filter(Boolean);
      const chaptersWithQuizzes = chapters.map((chapter: any) => ({
        ...chapter,
        quizzes: normalizedQuizzes.filter((quiz: any) => Number(quiz.chapter_id) === Number(chapter.id)),
      }));

      this.selectedCourse = {
        ...this.selectedCourse,
        chapters: chaptersWithQuizzes,
        quizzes: normalizedQuizzes,
      };
      if (this.selectedChapter?.id) {
        this.selectedChapter = chaptersWithQuizzes.find((chapter: any) => chapter.id === this.selectedChapter.id) || this.selectedChapter;
      }
      this.cdr.detectChanges();
    });
  }

  private refreshSelectedChapterVideos() {
    if (!this.selectedChapter?.id) return;

    this.coursesApi.getChapterVideos(this.selectedChapter.id).pipe(catchError(() => of([]))).subscribe(videos => {
      this.selectedChapter = { ...this.selectedChapter, videos };
    });
  }

  openCreateChapter() {
    this.isEditChapter = false;
    this.chapterForm = { title: '', content: '' };
    this.showChapterModal = true;
  }

  openEditChapter(ch: any) {
    this.isEditChapter = true;
    this.editChapterId = ch.id;
    this.chapterForm = { title: ch.title, content: ch.content || '' };
    this.showChapterModal = true;
  }

  closeChapterModal() { this.showChapterModal = false; }

  saveChapter() {
    if (!this.chapterForm.title.trim()) return;
    const payload = {
      title: this.chapterForm.title,
      content: this.chapterForm.content || '',
      course_id: this.selectedCourse.id,
    };

    if (this.isEditChapter) {
      this.coursesApi.updateChapter(this.editChapterId!, payload).pipe(catchError(err => {
        this.showToast(err?.error?.detail || 'Chapter update failed.', 'danger');
        return of(null);
      })).subscribe(result => {
        if (!result) return;
        this.showToast('Chapter updated', 'success');
        this.refreshSelectedCourse();
        this.closeChapterModal();
      });
    } else {
      this.coursesApi.createChapter(payload).pipe(catchError(err => {
        this.showToast(err?.error?.detail || 'Chapter creation failed.', 'danger');
        return of(null);
      })).subscribe(result => {
        if (!result) return;
        this.showToast('Chapter added', 'success');
        this.refreshSelectedCourse();
        this.closeChapterModal();
      });
    }
  }

  confirmDeleteChapter(ch: any) { this.deleteChapterTarget = ch; }
  cancelDeleteChapter() { this.deleteChapterTarget = null; }

  deleteChapter() {
    if (!this.deleteChapterTarget) return;
    this.coursesApi.deleteChapter(this.deleteChapterTarget.id).pipe(catchError(err => {
      this.showToast(err?.error?.detail || 'Chapter delete failed.', 'danger');
      return of(null);
    })).subscribe(result => {
      if (!result) return;
      this.deleteChapterTarget = null;
      this.refreshSelectedCourse();
      this.showToast('Chapter deleted', 'danger');
    });
  }

  // ── Video CRUD ──
  get videos(): any[] { return this.selectedChapter?.videos || []; }

  openCreateVideo() {
    this.isEditVideo = false;
    this.videoForm = { title: '', url: '', duration: 0, order: (this.videos.length + 1) };
    this.showVideoModal = true;
  }

  openEditVideo(v: any) {
    this.isEditVideo = true;
    this.editVideoId = v.id;
    this.videoForm = { title: v.title, url: v.url || '', duration: v.duration || 0, order: v.order || 1 };
    this.showVideoModal = true;
  }

  closeVideoModal() { this.showVideoModal = false; }

  saveVideo() {
    if (!this.videoForm.title.trim()) return;
    const payload = {
      title: this.videoForm.title,
      url: this.videoForm.url || '',
      duration: Number(this.videoForm.duration || 0),
      order: Number(this.videoForm.order || 1),
      chapter_id: this.selectedChapter.id,
    };

    if (this.isEditVideo) {
      this.coursesApi.updateVideo(this.editVideoId!, payload).pipe(catchError(err => {
        this.showToast(err?.error?.detail || 'Video update failed.', 'danger');
        return of(null);
      })).subscribe(result => {
        if (!result) return;
        this.showToast('Video updated', 'success');
        this.refreshSelectedChapterVideos();
        this.closeVideoModal();
      });
    } else {
      this.coursesApi.createVideo(payload).pipe(catchError(err => {
        this.showToast(err?.error?.detail || 'Video creation failed.', 'danger');
        return of(null);
      })).subscribe(result => {
        if (!result) return;
        this.showToast('Video added', 'success');
        this.refreshSelectedChapterVideos();
        this.closeVideoModal();
      });
    }
  }

  confirmDeleteVideo(v: any) { this.deleteVideoTarget = v; }
  cancelDeleteVideo() { this.deleteVideoTarget = null; }

  deleteVideo() {
    if (!this.deleteVideoTarget) return;
    this.coursesApi.deleteVideo(this.deleteVideoTarget.id).pipe(catchError(err => {
      this.showToast(err?.error?.detail || 'Video delete failed.', 'danger');
      return of(null);
    })).subscribe(result => {
      if (!result) return;
      this.deleteVideoTarget = null;
      this.refreshSelectedChapterVideos();
      this.showToast('Video deleted', 'danger');
    });
  }

  // ── Quiz CRUD ──
  get quizzes(): any[] { return this.selectedCourse?.quizzes || []; }

  openCreateQuiz() {
    this.isEditQuiz = false;
    const chapter = this.selectedChapter || this.chapters[0];
    this.quizForm = { title: chapter ? `${chapter.title} Quiz` : '', level: 'Beginner', chapter_id: chapter?.id || null, questions: [] };
    this.newQuestion = { q: '', a: ['', '', '', ''], correct: 0 };
    this.showQuizModal = true;
  }

  openCreateQuizForChapter(chapter: any) {
    this.selectedChapter = chapter;
    this.view = 'quizzes';
    this.isEditQuiz = false;
    this.quizForm = { title: `${chapter.title} Quiz`, level: this.selectedCourse?.difficulty || 'Beginner', chapter_id: chapter.id, questions: [] };
    this.newQuestion = { q: '', a: ['', '', '', ''], correct: 0 };
    this.showQuizModal = true;
    this.refreshSelectedCourse();
  }

  openEditQuiz(q: any) {
    this.isEditQuiz = true;
    this.editQuizId = q.id;
    this.quizForm = { title: q.title, level: q.level || 'Beginner', chapter_id: q.chapter_id || this.chapters[0]?.id || null, questions: JSON.parse(JSON.stringify(q.questions || [])) };
    this.newQuestion = { q: '', a: ['', '', '', ''], correct: 0 };
    this.showQuizModal = true;
  }

  closeQuizModal() { this.showQuizModal = false; }

  addQuestion() {
    if (!this.newQuestion.q.trim()) return;
    this.quizForm.questions.push({ ...this.newQuestion, a: [...this.newQuestion.a], correct: Number(this.newQuestion.correct) });
    this.newQuestion = { q: '', a: ['', '', '', ''], correct: 0 };
  }

  removeQuestion(i: number) { this.quizForm.questions.splice(i, 1); }

  saveQuiz() {
    if (!this.quizForm.title.trim()) return;
    if (!this.quizForm.chapter_id) {
      this.showToast('Create a chapter before adding a quiz.', 'danger');
      return;
    }
    const payload = {
      questions: this.adapter.quizPayload(this.quizForm.title, this.quizForm.questions),
      level: this.quizForm.level,
      chapter_id: Number(this.quizForm.chapter_id),
    };

    if (this.isEditQuiz) {
      this.coursesApi.updateQuiz(this.editQuizId!, payload).pipe(catchError(err => {
        this.showToast(err?.error?.detail || 'Quiz update failed.', 'danger');
        return of(null);
      })).subscribe(result => {
        if (!result) return;
        this.showToast('Quiz updated', 'success');
        this.refreshSelectedCourse();
        this.closeQuizModal();
      });
    } else {
      this.coursesApi.createQuiz(payload).pipe(catchError(err => {
        this.showToast(err?.error?.detail || 'Quiz creation failed.', 'danger');
        return of(null);
      })).subscribe(result => {
        if (!result) return;
        this.showToast('Quiz added', 'success');
        this.refreshSelectedCourse();
        this.closeQuizModal();
      });
    }
  }

  confirmDeleteQuiz(q: any) { this.deleteQuizTarget = q; }
  cancelDeleteQuiz() { this.deleteQuizTarget = null; }

  deleteQuiz() {
    if (!this.deleteQuizTarget) return;
    this.coursesApi.deleteQuiz(this.deleteQuizTarget.id).pipe(catchError(err => {
      this.showToast(err?.error?.detail || 'Quiz delete failed.', 'danger');
      return of(null);
    })).subscribe(result => {
      if (!result) return;
      this.deleteQuizTarget = null;
      this.refreshSelectedCourse();
      this.showToast('Quiz deleted', 'danger');
    });
  }

  showToast(msg: string, type: string) {
    clearTimeout(this.toastTimeout);
    this.toast = { msg, type };
    this.toastTimeout = setTimeout(() => this.toast = null, 3000);
  }

  levelColor(level: string) {
    if (level === 'Beginner') return 'lv-green';
    if (level === 'Intermediate') return 'lv-blue';
    return 'lv-orange';
  }
}
