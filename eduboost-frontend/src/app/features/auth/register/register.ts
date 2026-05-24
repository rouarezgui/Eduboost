import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './register.html',
  styleUrls: ['./register.css']
})
export class RegisterComponent {
  nameValue: string = '';
  emailValue: string = '';
  passwordValue: string = '';
  confirmPasswordValue: string = '';
  agreeTerms: boolean = false;
  showPassword: boolean = false;
  submitted: boolean = false;
  message: string = '';
  loading: boolean = false;

  constructor(private router: Router, private auth: AuthService) {}

  onRegister() {
    this.submitted = true;

    if (!this.isFormValid()) {
      this.message = 'Please correct the highlighted fields.';
      return;
    }
    this.loading = true;
    this.message = '';

    this.auth.registerApi({
      username: this.nameValue.trim(),
      email: this.emailValue.trim().toLowerCase(),
      password: this.passwordValue
    }).subscribe({
      next: () => {
        this.loading = false;
        this.message = 'Account created successfully. You can sign in now.';
        setTimeout(() => this.router.navigate(['/login']), 1200);
      },
      error: (err) => {
        this.loading = false;
        this.message = err?.error?.detail || 'Registration failed. Please try another email or username.';
      }
    });
  }

  isFormValid(): boolean {
    return (
      this.nameValue.length >= 3 &&
      this.isValidEmail(this.emailValue) &&
      this.isValidPassword(this.passwordValue) &&
      this.passwordValue === this.confirmPasswordValue &&
      this.agreeTerms
    );
  }

  isValidEmail(email: string): boolean {
    return /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email);
  }

  isValidPassword(password: string): boolean {
    return password.trim().length >= 6;
  }

  getPasswordStrength(): number {
    let strength = 0;
    const pwd = this.passwordValue;
    if (pwd.length >= 8) strength += 25;
    if (pwd.match(/[a-z]/)) strength += 25;
    if (pwd.match(/[A-Z]/)) strength += 25;
    if (pwd.match(/[0-9]/)) strength += 12.5;
    if (pwd.match(/[@$!%*?&]/)) strength += 12.5;
    return strength;
  }

  goToLogin() { this.router.navigate(['/login']); }
}
