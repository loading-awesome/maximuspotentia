import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-explainer',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './explainer.component.html',
  styleUrl: './explainer.component.css'
})
export class ExplainerComponent {}
