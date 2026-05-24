import { Component, OnInit, OnDestroy, PLATFORM_ID, Inject, ChangeDetectorRef } from '@angular/core';
import { isPlatformBrowser, CommonModule, Location } from '@angular/common';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { forkJoin, of, Subscription } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { ProgressApiService } from '../../../core/services/progress-api.service';
import { CoursesApiService } from '../../../core/services/courses-api.service';
import { BackendAdapterService } from '../../../core/services/backend-adapter.service';

@Component({
  selector: 'app-chapter',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './chapter.html',
  styleUrls: ['./chapter.css']
})
export class ChapterComponent implements OnInit, OnDestroy {
  course:       any = null;
  chapter:      any = null;
  courseId:     number = 0;
  chapterIndex: number = 0;
  videoUrl:     SafeResourceUrl | null = null;
  videoPlaying  = false;
  videos: any[] = [];
  activeVideo: any = null;
  loading = true;

  private sub!: Subscription;

  constructor(
    private route:       ActivatedRoute,
    private router:      Router,
    private progressApi: ProgressApiService,
    private coursesApi:  CoursesApiService,
    private adapter:     BackendAdapterService,
    private location:    Location,
    private sanitizer:   DomSanitizer,
    private cdr:         ChangeDetectorRef,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {}

  ngOnInit() {
    if (typeof window === 'undefined') return;
    this.sub = this.route.paramMap.subscribe(params => {
      const courseId  = Number(params.get('courseId'));
      const chapterId = Number(params.get('chapterId'));

      this.courseId     = courseId;
      this.course       = null;
      this.chapter      = null;
      this.loading      = true;
      this.videoPlaying = false;
      this.videoUrl     = null;

      forkJoin({
        courses: this.coursesApi.getCourses().pipe(catchError(() => of([]))),
        chapters: this.coursesApi.getCourseChapters(courseId).pipe(catchError(() => of([]))),
        videos: this.coursesApi.getChapterVideos(chapterId).pipe(catchError(() => of([]))),
      }).subscribe(({ courses, chapters, videos }) => {
        const backendCourse = courses.find((course: any) => course.id === courseId);

        if (!backendCourse) {
          this.loading = false;
          this.cdr.detectChanges();
          return;
        }

        this.course = this.adapter.normalizeCourse({
          ...backendCourse,
          id: courseId,
          chapters,
        });

        const idx = (this.course.chapters || []).findIndex((c: any) => Number(c.id) === Number(chapterId));
        this.chapterIndex = idx >= 0 ? idx : 0;
        this.chapter = idx >= 0 ? this.course.chapters?.[this.chapterIndex] : null;
        this.videos = (videos || []).sort((a: any, b: any) => Number(a.order || 0) - Number(b.order || 0));
        this.activeVideo = this.videos[0] || null;
        this.loading = false;
        this.cdr.detectChanges();
      });

      // Track progress via backend
      if (isPlatformBrowser(this.platformId)) {
        this.progressApi.createProgress({ course_id: courseId, chapter_id: chapterId, student_id: this.currentStudentId() })
          .pipe(catchError(() => of(null)))
          .subscribe();
      }
    });
  }

  ngOnDestroy() { this.sub?.unsubscribe(); }

  goToChapter(ch: any) {
    this.router.navigate(['/courses', this.courseId, 'chapters', ch.id]);
  }

  playVideo() {
    this.playSelectedVideo(this.activeVideo);
  }

  playSelectedVideo(video: any) {
    if (!isPlatformBrowser(this.platformId)) return;
    if (!video) return;

    this.activeVideo = video;
    const embedUrl = this.toEmbedUrl(video.url);
    if (embedUrl) {
      this.videoUrl = this.sanitizer.bypassSecurityTrustResourceUrl(embedUrl);
    }
    this.videoPlaying = true;
    this.progressApi.createProgress({
      score: 25,
      video_id: video.id,
      student_id: this.currentStudentId()
    }).pipe(catchError(() => of(null))).subscribe();
  }

  get videoId(): string | null {
    return this.youtubeId(this.activeVideo?.url);
  }

  private toEmbedUrl(url: string): string {
    const youtubeId = this.youtubeId(url);
    if (youtubeId) return `https://www.youtube.com/embed/${youtubeId}?autoplay=1&rel=0&modestbranding=1`;
    return url || '';
  }

  private youtubeId(url: string = ''): string | null {
    const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([A-Za-z0-9_-]{6,})/);
    return match?.[1] || null;
  }

  private currentStudentId(): number | undefined {
    if (typeof window === 'undefined') return undefined;
    try {
      return JSON.parse(window.localStorage?.getItem('user') || 'null')?.id;
    } catch {
      return undefined;
    }
  }

  get prevChapter(): any { return this.course?.chapters?.[this.chapterIndex - 1] || null; }
  get nextChapter():  any { return this.course?.chapters?.[this.chapterIndex + 1] || null; }

  goBack() { this.location.back(); }
}
