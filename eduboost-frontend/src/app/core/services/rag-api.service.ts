import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export const RAG_API_BASE = 'http://127.0.0.1:8001';

export interface RagAskResponse {
  answer: string;
  sources: string[];
  course?: string;
}

@Injectable({ providedIn: 'root' })
export class RagApiService {
  constructor(private http: HttpClient) {}

  ask(question: string, course: string): Observable<RagAskResponse> {
    return this.http.post<RagAskResponse>(`${RAG_API_BASE}/ask`, { question, course });
  }
}
