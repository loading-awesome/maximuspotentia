import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

type Pillar = 'Resources' | 'Body' | 'Skill' | 'Influence' | 'Freedom';
type PillarLink = 'financial' | 'physical' | 'spiritual' | '';

interface WeekMilestone {
  title: string;
  pillarLink?: PillarLink;
}

interface MonthlyGoal {
  title: string;
  outcome: string;
  weeks: WeekMilestone[];
  pillarLink?: PillarLink;
}

interface YearGoal {
  yearIndex: number;
  title: string;
  outcome: string;
  target: string;
  months: MonthlyGoal[];
}

interface FiveYearGoal {
  pillar: Pillar;
  title: string;
  description: string;
  success: string;
  horizon: string;
  why: string;
  years: YearGoal[];
  lastEdited?: string;
}

interface PlanData {
  goals: FiveYearGoal[];
  published: boolean;
  publishedAt?: string;
}

@Component({
  selector: 'app-five-year',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './five-year.component.html',
  styleUrl: './five-year.component.css'
})
export class FiveYearComponent implements OnInit {
  private readonly storageKey = 'mp_five_year_plan';
  private readonly pillars: Pillar[] = ['Resources', 'Body', 'Skill', 'Influence', 'Freedom'];

  currentStep = 1;
  selectedGoalIndex = 0;
  selectedYearIndex = 0;
  published = false;
  publishedAt?: string;

  goals: FiveYearGoal[] = [];
  llmOutput = '';
  validationErrors: string[] = [];

  readonly llmPrompt = [
    'Role: Strategic planner.',
    'Objective: Help define five long-term goals across fixed pillars, then reverse-engineer them into a 5-year plan.',
    '',
    'Interaction Rules (Critical - follow exactly)',
    'This is a two-step interaction.',
    '',
    'Step 1 - Clarifying Questions',
    '- Ask clarifying questions only.',
    '- Ask up to 6 questions, only if helpful.',
    '- All questions are optional; the user may skip any.',
    '- STOP after asking questions.',
    '- Do NOT generate the plan yet.',
    '',
    'Step 2 - Plan Generation',
    '- Generate the full plan only after the user responds or explicitly says "proceed."',
    '- If information is missing, make reasonable assumptions and proceed.',
    '- Output only the final structured plan.',
    '- Do not include explanations, commentary, or questions in Step 2.',
    '',
    'Planning Rules',
    '- One goal per pillar: Resources, Body, Skill, Influence, Freedom.',
    '- Exactly five goals total.',
    '- No tasks, habits, motivation, or tracking language.',
    '- Goals must include: title, description, definition of success, 5-year horizon date, justification ("why").',
    '- Each goal must include a 5-year reverse plan: yearly outcomes, monthly outcomes, weekly milestones.',
    '- Each month and week must include pillarLink: financial, physical, spiritual, or "".',
    '- Tone: calm, neutral, non-judgmental.',
    '',
    'Step 1 - Clarifying Questions (ask first, then STOP)',
    'You may skip any question.',
    'If you skip or say "proceed", I will infer and continue.',
    '',
    '1) Resources: When you think about resources over the next 5 years, what matters most to you?',
    '   (Examples: stability, growth, independence, optionality, simplicity - or something else)',
    '2) Body: Is your body currently more about improving, maintaining, or protecting?',
    '   (Any constraints you want respected, if relevant)',
    '3) Skill: Which kind of capability do you most want to deepen?',
    '   (Examples: professional, technical, creative, intellectual, leadership - or specify)',
    '4) Influence: How do you prefer to have impact, if at all?',
    '   (Examples: being relied on, shaping decisions, building systems, having a voice, staying independent)',
    '5) Freedom: Does freedom matter to you as a goal, or is it secondary to something else?',
    '   (If it matters: what kind? If not, I will keep it minimal.)',
    '6) Boundaries: Are there any boundaries you want this plan to respect?',
    '   (Examples: lifestyle, ethics, health, family, geography - optional)',
    '',
    'STOP HERE. Wait for the user\'s response or the word "proceed."',
    '',
    'Step 2 - Plan Generation (only after user response or "proceed")',
    '- Infer missing details conservatively.',
    '- Maintain balance across all five pillars.',
    '- Output the plan only in this exact structured format:',
    '{ "goals": [ { "pillar": "Resources", "title": "", "description": "", "success": "", "horizon": "YYYY-MM-DD", "why": "", "years": [ { "title": "", "outcome": "", "target": "", "months": [ { "title": "", "outcome": "", "pillarLink": "", "weeks": [ { "title": "", "pillarLink": "" } ] } ] } ] } ] }'
  ].join('\n');

  readonly examplePlan = `{
  "goals": [
    {
      "pillar": "Resources",
      "title": "Build resilient income streams",
      "description": "Create diversified income with clear leverage points.",
      "success": "Two income streams each exceeding $10k/month.",
      "horizon": "2029-12-31",
      "why": "Reduce dependency on a single source.",
      "years": [
        {
          "title": "Launch primary revenue engine",
          "outcome": "Ship a profitable core offer",
          "target": "$5k/month run rate",
          "months": [
            { "title": "Validate offer", "outcome": "Proof of demand", "pillarLink": "financial", "weeks": [ { "title": "Land 5 interviews", "pillarLink": "financial" } ] }
          ]
        }
      ]
    },
    {
      "pillar": "Body",
      "title": "Athletic, healthy baseline",
      "description": "Maintain energy, strength, and endurance as a daily default.",
      "success": "Consistent strength metrics and stable body composition.",
      "horizon": "2029-12-31",
      "why": "Energy is the foundation for everything else.",
      "years": []
    },
    {
      "pillar": "Skill",
      "title": "Mastery in core craft",
      "description": "Develop rare, defensible expertise in a chosen domain.",
      "success": "Recognized output or certification at senior level.",
      "horizon": "2029-12-31",
      "why": "Depth creates leverage.",
      "years": []
    },
    {
      "pillar": "Influence",
      "title": "Build a trusted platform",
      "description": "Create authority through consistent, high-quality output.",
      "success": "Sustained audience engagement and inbound opportunities.",
      "horizon": "2029-12-31",
      "why": "Trust compounds.",
      "years": []
    },
    {
      "pillar": "Freedom",
      "title": "Time and location independence",
      "description": "Design a life with flexible time and place.",
      "success": "Able to work from anywhere with controlled calendar.",
      "horizon": "2029-12-31",
      "why": "Freedom is the point of the system.",
      "years": []
    }
  ]
}`;

  ngOnInit() {
    const stored = localStorage.getItem(this.storageKey);
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        const data = this.normalizePlan(parsed);
        this.goals = data.goals;
        this.published = data.published;
        this.publishedAt = data.publishedAt;
      } catch {
        this.goals = this.buildDefaultGoals();
      }
    } else {
      this.goals = this.buildDefaultGoals();
    }

    if (this.published) {
      this.currentStep = 3;
    } else if (this.hasAnyAnchorData()) {
      this.currentStep = 2;
    }
  }

  get goalList(): FiveYearGoal[] {
    return this.goals;
  }

  selectGoal(index: number) {
    this.selectedGoalIndex = index;
    this.selectedYearIndex = 0;
  }

  selectYear(index: number) {
    this.selectedYearIndex = index;
  }

  selectedGoal(): FiveYearGoal {
    return this.goals[this.selectedGoalIndex];
  }

  selectedYear(): YearGoal {
    return this.selectedGoal().years[this.selectedYearIndex];
  }

  copyPrompt() {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(this.llmPrompt);
    }
  }

  loadExample() {
    this.llmOutput = this.examplePlan;
    this.validationErrors = [];
  }

  validateAndContinue() {
    this.validationErrors = [];
    const parsed = this.parsePlan(this.sanitizeJsonInput(this.llmOutput));
    if (!parsed) return;

    this.goals = parsed.goals;
    this.save();
    this.currentStep = 2;
  }

  backToStep(step: number) {
    this.currentStep = step;
  }

  proceedToStep3() {
    this.validationErrors = this.validateAnchors(this.goals);
    if (this.validationErrors.length > 0) return;
    this.currentStep = 3;
  }

  markGoalEdited(goal: FiveYearGoal) {
    goal.lastEdited = new Date().toISOString();
    this.save();
  }

  shouldWarnEdit(goal: FiveYearGoal): boolean {
    if (!goal.lastEdited) return false;
    const last = new Date(goal.lastEdited).getTime();
    const now = Date.now();
    return now - last < 1000 * 60 * 60 * 24 * 30;
  }

  getClarity(goal: FiveYearGoal) {
    return {
      specific: goal.title.trim().length > 3,
      success: goal.success.trim().length > 3,
      horizon: Boolean(goal.horizon)
    };
  }

  addMonth() {
    const months = this.selectedYear().months;
    if (months.length >= 3) return;
    months.push(this.buildMonthGoal());
    this.save();
  }

  removeMonth(index: number) {
    const months = this.selectedYear().months;
    if (months.length <= 1) return;
    months.splice(index, 1);
    this.save();
  }

  addWeek(monthIndex: number) {
    const weeks = this.selectedYear().months[monthIndex].weeks;
    if (weeks.length >= 5) return;
    weeks.push({ title: '' });
    this.save();
  }

  removeWeek(monthIndex: number, weekIndex: number) {
    const weeks = this.selectedYear().months[monthIndex].weeks;
    if (weeks.length <= 1) return;
    weeks.splice(weekIndex, 1);
    this.save();
  }

  autoFillPlaceholders() {
    const year = this.selectedYear();
    if (!year.title.trim()) year.title = 'Year outcome';
    if (!year.outcome.trim()) year.outcome = 'Defined annual outcome';
    if (!year.target.trim()) year.target = 'Measurable target';

    year.months.forEach((month, index) => {
      if (!month.title.trim()) month.title = `Month ${index + 1} focus`;
      if (!month.outcome.trim()) month.outcome = 'Monthly outcome';
      month.weeks.forEach((week, wIndex) => {
        if (!week.title.trim()) week.title = `Week ${wIndex + 1} milestone`;
      });
    });
    this.save();
  }

  publishPlan() {
    this.validationErrors = this.validateAnchors(this.goals);
    if (this.validationErrors.length > 0) return;
    this.published = true;
    this.publishedAt = new Date().toISOString();
    this.save();
  }

  enterEditMode() {
    this.published = false;
    this.save();
    this.currentStep = 2;
  }

  exportPlan() {
    const data: PlanData = { goals: this.goals, published: this.published, publishedAt: this.publishedAt };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'mp-five-year-plan.json';
    link.click();
    URL.revokeObjectURL(url);
  }

  save() {
    const data: PlanData = { goals: this.goals, published: this.published, publishedAt: this.publishedAt };
    localStorage.setItem(this.storageKey, JSON.stringify(data));
  }

  private buildDefaultGoals(): FiveYearGoal[] {
    return this.pillars.map(pillar => this.buildGoal(pillar));
  }

  private buildGoal(pillar: Pillar): FiveYearGoal {
    return {
      pillar,
      title: '',
      description: '',
      success: '',
      horizon: this.defaultHorizonDate(),
      why: '',
      years: Array.from({ length: 5 }, (_, index) => this.buildYearGoal(index)),
      lastEdited: undefined
    };
  }

  private buildYearGoal(yearIndex: number): YearGoal {
    return {
      yearIndex,
      title: '',
      outcome: '',
      target: '',
      months: Array.from({ length: 1 }, () => this.buildMonthGoal())
    };
  }

  private buildMonthGoal(): MonthlyGoal {
    return {
      title: '',
      outcome: '',
      weeks: Array.from({ length: 1 }, () => ({ title: '', pillarLink: '' })),
      pillarLink: ''
    };
  }

  private defaultHorizonDate(): string {
    const endYear = new Date().getFullYear() + 5;
    return `${endYear}-12-31`;
  }

  private normalizePlan(raw: any): PlanData {
    if (Array.isArray(raw)) {
      return { goals: this.normalizeGoals(raw), published: false };
    }

    if (raw && Array.isArray(raw.goals)) {
      return {
        goals: this.normalizeGoals(raw.goals),
        published: Boolean(raw.published),
        publishedAt: raw.publishedAt
      };
    }

    return { goals: this.buildDefaultGoals(), published: false };
  }

  private normalizeGoals(rawGoals: any[]): FiveYearGoal[] {
    const goalsByPillar: Partial<Record<Pillar, FiveYearGoal>> = {};
    rawGoals.forEach(goal => {
      if (goal && this.pillars.includes(goal.pillar)) {
        goalsByPillar[goal.pillar as Pillar] = goal as FiveYearGoal;
      }
    });

    return this.pillars.map(pillar => {
      const existing = goalsByPillar[pillar];
      if (!existing) return this.buildGoal(pillar);
      return {
        ...this.buildGoal(pillar),
        ...existing,
        pillar,
        years: this.normalizeYears(existing.years)
      };
    });
  }

  private normalizeYears(rawYears: any): YearGoal[] {
    const years = Array.isArray(rawYears) ? rawYears : [];
    const normalized = Array.from({ length: 5 }, (_, index) => this.buildYearGoal(index));
    return normalized.map((fallback, index) => {
      const existing = years[index];
      if (!existing) return fallback;
      return {
        ...fallback,
        ...existing,
        months: this.normalizeMonths(existing.months)
      };
    });
  }

  private normalizeMonths(rawMonths: any): MonthlyGoal[] {
    const months = Array.isArray(rawMonths) ? rawMonths.slice(0, 3) : [];
    if (months.length === 0) return [this.buildMonthGoal()];
    return months.map(month => ({
      ...this.buildMonthGoal(),
      ...month,
      pillarLink: month?.pillarLink ?? '',
      weeks: this.normalizeWeeks(month?.weeks)
    }));
  }

  private normalizeWeeks(rawWeeks: any): WeekMilestone[] {
    const weeks = Array.isArray(rawWeeks) ? rawWeeks.slice(0, 5) : [];
    if (weeks.length === 0) return [{ title: '', pillarLink: '' }];
    return weeks.map(week => ({ title: week?.title || '', pillarLink: week?.pillarLink ?? '' }));
  }

  private parsePlan(raw: string): PlanData | null {
    if (!raw.trim()) {
      this.validationErrors = ['Paste the LLM output before continuing.'];
      return null;
    }

    let parsed: any;
    try {
      parsed = JSON.parse(raw);
    } catch {
      this.validationErrors = ['The plan must be valid JSON. Copy the prompt and ask the LLM to output JSON only.'];
      return null;
    }

    if (!parsed || !Array.isArray(parsed.goals)) {
      this.validationErrors = ['The JSON must include a "goals" array with five pillars.'];
      return null;
    }

    const normalized = this.normalizePlan(parsed);
    const errors = this.validateAnchors(normalized.goals);
    if (errors.length > 0) {
      this.validationErrors = errors;
      return null;
    }

    return normalized;
  }

  private sanitizeJsonInput(raw: string): string {
    return raw
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/\u00A0/g, ' ');
  }

  private validateAnchors(goals: FiveYearGoal[]): string[] {
    const errors: string[] = [];
    const seen = new Set<Pillar>();

    goals.forEach(goal => {
      if (!goal.pillar || !this.pillars.includes(goal.pillar)) {
        errors.push('Each goal must map to one of the five pillars.');
        return;
      }
      if (seen.has(goal.pillar)) {
        errors.push(`You have more than one goal for ${goal.pillar}.`);
      }
      seen.add(goal.pillar);

      if (!goal.title.trim()) {
        errors.push(`${goal.pillar} is missing a goal title.`);
      }
      if (!goal.description.trim()) {
        errors.push(`${goal.pillar} needs a short description.`);
      }
      if (!goal.success.trim()) {
        errors.push(`${goal.pillar} does not define what success looks like.`);
      }
      if (!goal.horizon) {
        errors.push(`${goal.pillar} needs a five-year end date.`);
      }
    });

    this.pillars.forEach(pillar => {
      if (!seen.has(pillar)) {
        errors.push(`You are missing a goal for ${pillar}.`);
      }
    });

    return Array.from(new Set(errors));
  }

  private hasAnyAnchorData(): boolean {
    return this.goals.some(goal => goal.title.trim() || goal.success.trim() || goal.description.trim());
  }
}
