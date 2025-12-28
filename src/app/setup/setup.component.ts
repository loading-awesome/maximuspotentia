import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

interface UserSettings {
  misogiTitle: string;
  misogiDesc: string;
  misogiDate: string; // ISO Date string
  weightMode: 'LOSS' | 'MAINTAIN' | 'GAIN';
  startWeight: number;
  goalWeight: number;
  weeklyReviewDay: number; // 0=Sun, 1=Mon, etc.
}

@Component({
  selector: 'app-setup',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './setup.component.html',
  styleUrl: './setup.component.css'
})
export class SetupComponent implements OnInit {
  settings: UserSettings = {
    misogiTitle: '',
    misogiDesc: '',
    misogiDate: '',
    weightMode: 'LOSS',
    startWeight: 0,
    goalWeight: 0,
    weeklyReviewDay: 0
  };

  constructor(private router: Router) {}

  submitted = false;

  ngOnInit() {
    const storedSettings = localStorage.getItem('mp_settings');
    if (storedSettings) {
      this.settings = JSON.parse(storedSettings);
    }
    if (!this.settings.weightMode) {
      this.settings.weightMode = 'LOSS';
    }

    const storedSetup = localStorage.getItem('mp_setup_complete');
    if (storedSetup === 'true') {
      this.router.navigate(['/']);
    }
  }

  completeSetup(form: NgForm) {
    this.submitted = true;
    if (form.invalid) return;
    localStorage.setItem('mp_settings', JSON.stringify(this.settings));
    localStorage.setItem('mp_setup_complete', 'true');
    this.router.navigate(['/five-year']);
  }
}
