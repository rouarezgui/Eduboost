import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class BackendAdapterService {
  normalizeCourse(course: any, localCourse?: any): any {
    const title = course?.title || localCourse?.title || 'Untitled course';
    const difficulty = this.normalizeDifficulty(course?.difficulty || localCourse?.difficulty);

    return {
      ...localCourse,
      ...course,
      title,
      difficulty,
      description: course?.description || localCourse?.description || `Build practical skills with ${title}.`,
      category: course?.category || localCourse?.category || this.categoryFromTitle(title),
      duration: course?.duration || localCourse?.duration || 'Self-paced',
      image: course?.image || localCourse?.image || this.imageForCourse(course?.id || localCourse?.id || title),
      chapters: course?.chapters || localCourse?.chapters || [],
      quizzes: course?.quizzes || localCourse?.quizzes || [],
      price: course?.price ?? localCourse?.price ?? 0,
    };
  }

  normalizeCourses(courses: any[] = [], localCourses: any[] = []): any[] {
    return courses.map(course => {
      const local = localCourses.find(item => this.sameTitle(item.title, course.title));
      return this.normalizeCourse(course, local);
    });
  }

  normalizeQuiz(quiz: any): any | null {
    const title = this.parseQuizTitle(quiz?.questions);
    const parsedQuestions = this.parseQuestions(quiz?.questions);

    if (!parsedQuestions.length) return null;

    return {
      ...quiz,
      title: quiz?.title || title || `${this.normalizeDifficulty(quiz?.level)} Quiz`,
      questions: parsedQuestions,
    };
  }

  quizPayload(title: string, questions: any[]): string {
    return JSON.stringify({ title, questions });
  }

  private parseQuestions(raw: any): any[] {
    if (Array.isArray(raw)) return this.validQuestions(raw);
    if (typeof raw !== 'string') return [];

    try {
      const parsed = JSON.parse(raw);
      return this.validQuestions(Array.isArray(parsed) ? parsed : parsed?.questions);
    } catch {
      return [];
    }
  }

  private parseQuizTitle(raw: any): string {
    if (typeof raw !== 'string') return '';

    try {
      const parsed = JSON.parse(raw);
      return typeof parsed?.title === 'string' ? parsed.title : '';
    } catch {
      return '';
    }
  }

  private validQuestions(questions: any[] = []): any[] {
    return questions.filter(question =>
      typeof question?.q === 'string' &&
      Array.isArray(question?.a) &&
      Number.isInteger(question?.correct)
    );
  }

  private normalizeDifficulty(value: string | undefined): string {
    const normalized = (value || 'Beginner').toLowerCase();
    if (['advanced', 'avance', 'avancé', 'difficile', 'hard'].includes(normalized)) return 'Advanced';
    if (['intermediate', 'moy', 'medium', 'moyen'].includes(normalized)) return 'Intermediate';
    return 'Beginner';
  }

  private categoryFromTitle(title: string): string {
    const lower = title.toLowerCase();
    if (lower.includes('python') || lower.includes('java') || lower.includes('web')) return 'Programming';
    if (lower.includes('math')) return 'Mathematics';
    if (lower.includes('marketing')) return 'Marketing';
    if (lower.includes('english')) return 'Languages';
    return 'General';
  }

  private imageForCourse(seed: string | number): string {
    return `https://picsum.photos/seed/eduboost-${encodeURIComponent(String(seed))}/900/520`;
  }

  private sameTitle(left = '', right = ''): boolean {
    return left.trim().toLowerCase() === right.trim().toLowerCase();
  }
}
