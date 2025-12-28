import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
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
    misogiTitle: 'Grand Canyon Rim-to-Rim',
    misogiDesc: 'The ultimate endurance test. 24 miles. 5000ft elevation gain. One day.',
    misogiDate: new Date(new Date().getFullYear(), 9, 25).toISOString(),
    weightMode: 'LOSS',
    startWeight: 0,
    goalWeight: 0,
    weeklyReviewDay: 0
  };

  constructor(private router: Router) {}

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

  completeSetup() {
    localStorage.setItem('mp_settings', JSON.stringify(this.settings));
    localStorage.setItem('mp_setup_complete', 'true');
    this.router.navigate(['/']);
  }
}
