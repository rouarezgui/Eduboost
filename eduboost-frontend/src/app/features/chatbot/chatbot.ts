import { Component, ViewChild, ElementRef, AfterViewChecked, OnInit, PLATFORM_ID, Inject, afterNextRender } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Location } from '@angular/common';
import { catchError, timeout } from 'rxjs/operators';
import { of } from 'rxjs';
import { StudentApiService } from '../../core/services/student-api.service';
import { RagApiService } from '../../core/services/rag-api.service';

@Component({
  selector: 'app-chatbot',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './chatbot.html',
  styleUrls: ['./chatbot.css']
})
export class ChatbotComponent implements AfterViewChecked, OnInit {
  @ViewChild('scrollEl') scrollEl!: ElementRef;

  messages: Array<{from:string, text:string, time:string}> = [
    { from: 'bot', text: 'Hello! I\'m EduBoost, your AI learning assistant. How can I help you today? 🎓', time: this.now() }
  ];
  input = '';
  isTyping = false;
  selectedCourse = 'droit';
  private loaded = false;

  suggestions = [
    'Summarize this course',
    'What should I revise first?',
    'Generate practice questions',
    'Explain the hardest chapter'
  ];

  ragCourses = [
    { value: 'droit', label: 'Droit' },
    { value: 'rechercheOP', label: 'Recherche OP' }
  ];

  private responses: Record<string, string> = {
    default: 'Hi! I am EduBoost, your learning assistant. Ask me anything about your course, quizzes, progress, or how to study better, and I will explain it clearly.',
    course: 'I can explain your course, help with chapters, and suggest what to study next. Tell me what part you want to understand.',
    catalog: 'If you want to explore available courses, open the Catalog page. I can also help you choose what to study first.',
    progress: 'Your progress is shown in the Dashboard. I can explain what the percentages mean and how to improve your learning routine.',
    quiz: 'Quizzes are there to help you practice. I can tell you how to prepare and what kind of questions to expect.',
    password: 'If you need to reset your password, contact the administrator so they can help you safely access your account.',
    study: 'Good study habits help a lot: review each chapter, take notes, ask questions here, and practice with quizzes.',
    help: 'I can explain topics, summarize chapters, give study advice, and answer questions about your course. What do you want to learn now?',
    explain: 'I can explain any topic step by step. Just tell me which chapter or concept you want to understand.',
    hello: 'Hello! I am here to help you study. Ask me anything about your course or how to learn better.',
  };

  constructor(
    private location: Location,
    private studentApi: StudentApiService,
    private ragApi: RagApiService,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {
    afterNextRender(() => this.loadSavedChat());
    if (typeof window !== 'undefined') setTimeout(() => this.loadSavedChat(), 0);
  }

  ngOnInit() {
    this.loadSavedChat();
  }

  private loadSavedChat() {
    if (this.loaded || typeof window === 'undefined') return;
    this.loaded = true;
    this.studentApi.getActivities().pipe(catchError(() => of([]))).subscribe((activities: any[]) => {
      const savedChat = activities
        .filter(a => typeof a.action === 'string' && a.action.startsWith('chat:'))
        .reverse()
        .map(a => {
          const from = a.action.startsWith('chat:user:') ? 'user' : 'bot';
          const text = a.action.replace(/^chat:(user|bot):/, '');
          return { from, text, time: this.formatTime(a.timestamp) };
        });

      if (savedChat.length) {
        this.messages = savedChat;
      }
    });
  }

  now() {
    const d = new Date();
    return d.getHours().toString().padStart(2,'0') + ':' + d.getMinutes().toString().padStart(2,'0');
  }

  formatTime(value?: string) {
    const d = value ? new Date(value) : new Date();
    if (Number.isNaN(d.getTime())) return this.now();
    return d.getHours().toString().padStart(2,'0') + ':' + d.getMinutes().toString().padStart(2,'0');
  }

  ngAfterViewChecked() {
    this.scrollToBottom();
  }

  scrollToBottom() {
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      if (this.scrollEl) {
        this.scrollEl.nativeElement.scrollTop = this.scrollEl.nativeElement.scrollHeight;
      }
    } catch(e) {}
  }

  send() {
    const text = this.input.trim();
    if (!text) return;
    const userMessage = { from: 'user', text, time: this.now() };
    this.messages.push(userMessage);
    this.input = '';
    this.saveChatMessage(userMessage.from, userMessage.text);

    const botMessage = { from: 'bot', text: 'I am checking your question and the course/site content now…', time: this.now() };
    this.messages.push(botMessage);
    this.saveChatMessage(botMessage.from, botMessage.text);
    this.isTyping = true;

    try {
      this.ragApi.ask(text, this.selectedCourse).pipe(
        timeout(30000),
        catchError(() => of({ answer: 'I could not reach the AI backend. Please make sure the backend server is running and try again.', sources: [] }))
      ).subscribe((response) => {
        this.isTyping = false;
        botMessage.text = this.formatRagReply(response.answer, response.sources);
        botMessage.time = this.now();
        this.saveChatMessage(botMessage.from, botMessage.text);
      }, () => {
        this.isTyping = false;
        botMessage.text = 'I could not fetch a full answer right now. Please try again later.';
        botMessage.time = this.now();
        this.saveChatMessage(botMessage.from, botMessage.text);
      });
    } catch {
      this.isTyping = false;
      botMessage.text = 'I could not send your question. Please try again.';
      botMessage.time = this.now();
      this.saveChatMessage(botMessage.from, botMessage.text);
    }
  }

  saveChatMessage(from: string, text: string) {
    this.studentApi.createActivity({
      action: `chat:${from}:${text}`,
      timestamp: new Date().toISOString()
    }).pipe(catchError(() => of(null))).subscribe();
  }

  getReply(text: string): string {
    const t = text.toLowerCase();
    for (const [key, val] of Object.entries(this.responses)) {
      if (key !== 'default' && t.includes(key)) return val;
    }
    return this.responses['default'];
  }

  private formatRagReply(answer: string, sources: string[] = []): string {
    const uniqueSources = Array.from(new Set(sources)).filter(Boolean);
    if (!uniqueSources.length) return answer;
    return `${answer}\n\nSources: ${uniqueSources.join(', ')}`;
  }

  useSuggestion(s: string) {
    this.input = s;
    this.send();
  }

  onEnter(e: any) {
    if (!e.shiftKey) {
      e.preventDefault();
      this.send();
    }
  }

  autoResize(e: any) {
    e.target.style.height = 'auto';
    e.target.style.height = Math.min(e.target.scrollHeight, 140) + 'px';
  }

  clearChat() {
    this.messages = [{ from: 'bot', text: 'Chat cleared! I am ready to help you again. Ask me anything about your courses or study plan.', time: this.now() }];
  }

  goBack() { this.location.back(); }
}
