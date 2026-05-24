import { Injectable } from '@angular/core';

export type RiskLevel = 'low' | 'medium' | 'high';

export interface QuizResultLike {
  score?: number | string | null;
  errors?: number | string | null;
}

export interface ProgressLike {
  score?: number | string | null;
  time?: number | string | null;
}

export interface StudentAnalytics {
  score: number;
  progress: number;
  risk: RiskLevel;
  riskPercent: number;
  recommendation: string;
  quizzesTaken: number;
  totalErrors: number;
}

@Injectable({ providedIn: 'root' })
export class StudentAnalyticsService {
  calculate(results: QuizResultLike[] = [], progress: ProgressLike[] = []): StudentAnalytics {
    const scores = results
      .map(result => this.toNumber(result.score))
      .filter(score => Number.isFinite(score));

    const score = scores.length ? this.round(this.average(scores)) : 0;
    const progressFromQuiz = this.round(this.quizCompletionProgress(scores.length, score));
    const progressFromBackend = this.progressFromBackend(progress);
    const calculatedProgress = progressFromBackend > 0
      ? this.round((progressFromQuiz * 0.7) + (progressFromBackend * 0.3))
      : progressFromQuiz;
    const progressScore = this.clamp(calculatedProgress);
    const totalErrors = results.reduce((sum, result) => sum + this.toNumber(result.errors), 0);
    const riskPercent = this.calculateRiskPercent(score, progressScore, totalErrors, scores.length);
    const risk = this.riskLevel(riskPercent);

    return {
      score,
      progress: progressScore,
      risk,
      riskPercent,
      recommendation: this.recommendationFor(score, progressScore, risk),
      quizzesTaken: scores.length,
      totalErrors,
    };
  }

  recommendationFor(score: number, progress: number, risk: RiskLevel): string {
    if (risk === 'high') {
      return 'Review the core lesson, retake the quiz, and focus first on the questions you missed.';
    }

    if (risk === 'medium') {
      return 'Practice the weak topics, then complete one more quiz to stabilize your progress.';
    }

    if (score >= 85 && progress >= 80) {
      return 'Great momentum. Move to advanced exercises and keep challenging yourself.';
    }

    return 'Keep a steady pace and complete the next quiz to raise your mastery score.';
  }

  private progressFromBackend(progress: ProgressLike[]): number {
    const scores = progress
      .map(item => this.toNumber(item.score))
      .filter(score => Number.isFinite(score));

    return scores.length ? this.clamp(this.average(scores)) : 0;
  }

  private quizCompletionProgress(quizCount: number, score: number): number {
    if (quizCount === 0) return 0;

    const activityWeight = Math.min(quizCount * 20, 100);
    return (activityWeight * 0.45) + (score * 0.55);
  }

  private calculateRiskPercent(score: number, progress: number, totalErrors: number, quizCount: number): number {
    if (quizCount === 0) return 70;

    const errorPenalty = Math.min(totalErrors * 4, 30);
    return this.clamp(Math.round((100 - score) * 0.55 + (100 - progress) * 0.35 + errorPenalty * 0.1));
  }

  private riskLevel(riskPercent: number): RiskLevel {
    if (riskPercent >= 60) return 'high';
    if (riskPercent >= 35) return 'medium';
    return 'low';
  }

  private average(values: number[]): number {
    return values.reduce((sum, value) => sum + value, 0) / values.length;
  }

  private toNumber(value: number | string | null | undefined): number {
    const parsed = Number(value ?? 0);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  private round(value: number): number {
    return Math.round(this.clamp(value));
  }

  private clamp(value: number): number {
    return Math.max(0, Math.min(100, value));
  }
}
