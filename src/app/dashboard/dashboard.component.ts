import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

// Simple Favico type definition
declare var Favico: any;

type DayType = 'FAST' | 'EAT';
type LogStatus = 'PERFECT' | 'PARTIAL' | 'MISSED';

interface DailyState {
  deepWork: boolean;
  steps: boolean;
  post: boolean;
  lift?: boolean;
  weighIn?: boolean;
}

interface DailyLog {
  date: string; // ISO date key
  status: LogStatus;
  facts: {
    deepWork: boolean;
    steps: boolean;
    lift: boolean;
    post: boolean;
    noAlcohol: boolean;
    weight?: number; // Added
  };
  notes: string; // max 140
  tomorrow: {
    dayType: DayType;
    deepWork: boolean;
    steps: boolean;
    lift: boolean;
    post: boolean;
    notes: string; // max 140
  }
}

interface WeeklyReview {
  weekStartDate: string; // ISO date key
  wentWell: string;
  didntGoWell: string;
  nextWeekGoals: string;
  lastWeekGrade: string; // Reflection on previous goals
}

interface MonthlyReview {
  monthStartDate: string; // ISO date key
  wentWell: string;
  didntGoWell: string;
  nextMonthGoals: string;
  lastMonthGrade: string; // Reflection on previous goals
}

type DashboardPillar = 'financial' | 'physical' | 'spiritual';

interface PillarItem {
  title: string;
  meta: string;
}

interface DailyGoalItem {
  date: Date;
  notes: string;
}

interface WeeklyReviewWindow {
  review: WeeklyReview;
  start: Date;
  end: Date;
}

interface MonthlyReviewWindow {
  review: MonthlyReview;
  start: Date;
  end: Date;
}

interface UserSettings {
  misogiTitle: string;
  misogiDesc: string;
  misogiDate: string; // ISO Date string
  weightMode: 'LOSS' | 'MAINTAIN' | 'GAIN';
  startWeight: number;
  goalWeight: number;
  weeklyReviewDay: number; // 0=Sun, 1=Mon, etc.
}

interface CalendarDay {
  date: Date;
  isToday: boolean;
  isPast: boolean;
  isFuture: boolean;
  dayType: DayType;
  inMonth: boolean;
  state?: DailyState;
  log?: DailyLog;
  isWeighInDay: boolean;
  isMisogi: boolean;
  isPerfect: boolean;
}

type HistoryItem =
  | { type: 'LOG', data: DailyLog, date: Date }
  | { type: 'REVIEW', data: WeeklyReview, date: Date }
  | { type: 'MONTHLY_REVIEW', data: MonthlyReview, date: Date };

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css']
})
export class DashboardComponent implements OnInit {
  today = new Date();
  currentMonth = new Date();

  // Favico Instance
  favicon: any;

  // View State
  showSettings = false;
  showDailyLog = false;
  showWeeklyReview = false;
  showMonthlyReview = false;
  setupComplete = false;

  // Data State
  settings: UserSettings = {
    misogiTitle: "Grand Canyon Rim-to-Rim",
    misogiDesc: "The ultimate endurance test. 24 miles. 5000ft elevation gain. One day.",
    misogiDate: '',
    weightMode: 'LOSS',
    startWeight: 0,
    goalWeight: 0,
    weeklyReviewDay: 0 // Default Sunday
  };

  history: Record<string, DailyState> = {};
  logs: Record<string, DailyLog> = {};
  weeklyReviews: Record<string, WeeklyReview> = {};
  monthlyReviews: Record<string, MonthlyReview> = {};
  weightLog: Record<string, number> = {};
  planPublished = false;
  pillarItems: Record<DashboardPillar, PillarItem[]> = { financial: [], physical: [], spiritual: [] };

  todayState: DailyState = this.getEmptyState();
  todayLog: DailyLog = this.getEmptyLog();

  // Weekly Review Draft
  currentWeeklyReview: WeeklyReview = this.getEmptyWeeklyReview();
  currentMonthlyReview: MonthlyReview = this.getEmptyMonthlyReview();

  currentWeight: number = 330;

  // Calendar
  calendarDays: CalendarDay[] = [];
  weekDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  constructor(private router: Router) { }

  ngOnInit() {
    // Force Today to be Local Midnight
    const now = new Date();
    this.today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    this.currentMonth = new Date(this.today.getFullYear(), this.today.getMonth(), 1);

    this.loadData();
    if (!this.setupComplete) {
      this.router.navigate(['/setup']);
      return;
    }
    this.generateCalendar();
    this.loadTodayState();
    this.initTodayLog();

    // Initialize Favico
    try {
      this.favicon = new Favico({
        animation: 'pop',
        bgColor: '#FBBF24',
        textColor: '#000',
        position: 'up'
      });
      this.updateFavicon();
    } catch (e) {
      console.warn('Favico failed to load', e);
    }
  }

  // --- Getters ---

  get dayType(): DayType {
    return this.getDayType(this.today);
  }

  get showDayType(): boolean {
    return this.settings.weightMode !== 'MAINTAIN';
  }

  get isWeighInToday(): boolean {
    return this.showWeightTracking && this.today.getDay() === 0;
  }

  get isReviewDay(): boolean {
    return this.today.getDay() === (this.settings.weeklyReviewDay ?? 0);
  }

  get isMonthlyReviewDay(): boolean {
    const lastDay = this.getMonthEndDate(this.today);
    return this.today.getTime() === lastDay.getTime();
  }

  get showWeightTracking(): boolean {
    return this.settings.weightMode !== 'MAINTAIN';
  }
  get hasWeeklyReviewThisWeek(): boolean {
    // Logic: Find the most recent "Review Day" and check if it has a review
    const d = new Date(this.today);
    const todayDay = d.getDay();
    const targetDay = this.settings.weeklyReviewDay ?? 0;

    let diff = todayDay - targetDay;
    if (diff < 0) diff += 7;

    d.setDate(d.getDate() - diff);
    const key = this.getDateKey(d);
    return !!this.weeklyReviews[key];
  }

  get hasMonthlyReviewThisMonth(): boolean {
    const monthStart = this.getMonthStartDate(this.today);
    const key = this.getDateKey(monthStart);
    return !!this.monthlyReviews[key];
  }

  get isTodayLogged(): boolean {
    const key = this.getDateKey(this.today);
    return !!this.logs[key];
  }

  get daysUntilMisogi() {
    const target = new Date(this.settings.misogiDate);
    const diff = target.getTime() - this.today.getTime();
    return Math.ceil(diff / (1000 * 3600 * 24));
  }

  get streak() {
    // Calculate current streak based on LOGS primarily
    // If a Log exists, its status is truth. If no Log, fallback to history state (legacy) is acceptable but deprecated.
    // Strict Mode: Only Check LOGS.

    let count = 0;
    let d = new Date(this.today);

    // If today is not logged, check starting yesterday
    if (!this.logs[this.getDateKey(d)]) {
      d.setDate(d.getDate() - 1);
    }

    while (true) {
      const key = this.getDateKey(d);
      const log = this.logs[key];

      if (log && log.status === 'PERFECT') {
        count++;
        d.setDate(d.getDate() - 1);
      } else {
        break;
      }
    }
    return count;
  }

  get logsCount() {
    return Object.values(this.logs).length;
  }

  get reviewsCount() {
    return Object.keys(this.weeklyReviews).length;
  }

  get userLevel(): string {
    const logs = this.logsCount;
    const reviews = this.reviewsCount;

    if (logs < 7) return 'Initiate';
    if (logs >= 7 && reviews < 4) return 'Builder';
    if (reviews >= 4 && (reviews < 12 || logs < 90)) return 'Architect';
    if (reviews >= 12 && logs >= 90) return 'Titan';
    return 'Architect';
  }

  get nextLevelInfo(): string {
    const current = this.userLevel;
    const logsCount = this.logsCount;
    const reviewsCount = this.reviewsCount;

    if (current === 'Initiate') return `${7 - logsCount} Logs to Builder`;
    if (current === 'Builder') return `${4 - reviewsCount} Reviews to Architect`;
    if (current === 'Architect') return `${12 - reviewsCount} Reviews to Titan`;
    return 'Max Level Reached';
  }

  get recentHistory(): HistoryItem[] {
    const items: HistoryItem[] = [];

    // Add Logs
    Object.values(this.logs).forEach(log => {
      // Handle legacy ISO or new Epoch keys
      const date = isNaN(Number(log.date)) ? new Date(log.date) : new Date(Number(log.date));
      items.push({ type: 'LOG', data: log, date: date });
    });

    // Add Reviews
    Object.values(this.weeklyReviews).forEach(review => {
      const date = isNaN(Number(review.weekStartDate)) ? new Date(review.weekStartDate) : new Date(Number(review.weekStartDate));
      items.push({ type: 'REVIEW', data: review, date: date });
    });

    // Add Monthly Reviews
    Object.values(this.monthlyReviews).forEach(review => {
      const date = isNaN(Number(review.monthStartDate)) ? new Date(review.monthStartDate) : new Date(Number(review.monthStartDate));
      items.push({ type: 'MONTHLY_REVIEW', data: review, date: date });
    });

    // Sort desc
    return items.sort((a, b) => b.date.getTime() - a.date.getTime()).slice(0, 20);
  }

  // Getter for template backward compat (can remove later if updated HTML)
  get recentLogs(): DailyLog[] {
    return this.recentHistory.filter(h => h.type === 'LOG').map(h => h.data as DailyLog);
  }

  get upcomingDailyGoals(): DailyGoalItem[] {
    const items: DailyGoalItem[] = [];
    for (let i = 0; i < 7; i++) {
      const date = new Date(this.today);
      date.setDate(this.today.getDate() + i);
      const prev = new Date(date);
      prev.setDate(date.getDate() - 1);

      const prevLog = this.getLogForDate(prev);
      const notes = prevLog?.tomorrow?.notes?.trim();
      if (notes) items.push({ date, notes });
    }
    return items;
  }

  get currentWeekReview(): WeeklyReviewWindow | null {
    const reviewDate = this.getReviewDateFor(this.today);
    reviewDate.setDate(reviewDate.getDate() - 7);
    const review = this.getReviewForDate(reviewDate);
    if (!review) return null;

    const end = new Date(reviewDate);
    end.setDate(reviewDate.getDate() + 6);

    return { review, start: reviewDate, end };
  }

  get currentMonthReview(): MonthlyReviewWindow | null {
    const monthStart = this.getMonthStartDate(this.today);
    const review = this.getMonthlyReviewForDate(monthStart);
    if (!review) return null;

    const end = this.getMonthEndDate(monthStart);
    return { review, start: monthStart, end };
  }



  // --- Actions ---

  toggle(key: keyof DailyState) {
    // @ts-ignore
    this.todayState[key] = !this.todayState[key];
    this.saveTodayState();
    this.updateFavicon();
    // Sync to TodayLog draft
    // @ts-ignore
    if (this.todayLog.facts[key] !== undefined) this.todayLog.facts[key] = this.todayState[key];
  }

  changeMonth(delta: number) {
    this.currentMonth = new Date(this.currentMonth.getFullYear(), this.currentMonth.getMonth() + delta, 1);
    this.generateCalendar();
  }

  toggleSettings() {
    this.showSettings = !this.showSettings;
  }

  openDailyLog() {
    // Pre-fill log with current state
    this.initTodayLog();
    this.updateLogStatus(); // Calculate initial status
    this.showDailyLog = true;
  }

  closeDailyLog() {
    this.showDailyLog = false;
  }

  saveDailyLog() {
    const key = this.getDateKey(this.today);

    // Ensure status is up to date
    this.updateLogStatus();

    // Handle Weight Update from Log
    if (this.showWeightTracking && this.todayLog.facts.weight) {
      this.currentWeight = this.todayLog.facts.weight;
      this.weightLog[key] = this.currentWeight;
      localStorage.setItem('mp_weight', JSON.stringify(this.weightLog));
    }

    this.logs[key] = this.todayLog;
    localStorage.setItem('mp_logs', JSON.stringify(this.logs));

    this.showDailyLog = false;
    this.generateCalendar();
  }

  openWeeklyReview() {
    // Determine the correct review date key based on configurable review day
    const reviewDay = new Date(this.today);
    const todayDay = reviewDay.getDay();
    const targetDay = this.settings.weeklyReviewDay ?? 0;

    // Calculate days back to most recent review day
    let diff = todayDay - targetDay;
    if (diff < 0) diff += 7;

    // Set to the target review day (force to midnight)
    reviewDay.setDate(reviewDay.getDate() - diff);
    reviewDay.setHours(0, 0, 0, 0);

    const key = this.getDateKey(reviewDay);

    if (this.weeklyReviews[key]) {
      this.currentWeeklyReview = this.weeklyReviews[key];
    } else {
      this.currentWeeklyReview = this.getEmptyWeeklyReview();
      this.currentWeeklyReview.weekStartDate = key;

      // Load last week's goals for "Grade"
      const lastReviewDate = new Date(reviewDay);
      lastReviewDate.setDate(lastReviewDate.getDate() - 7);
      const lastKey = this.getDateKey(lastReviewDate);
      const lastReview = this.weeklyReviews[lastKey];

      if (lastReview && lastReview.nextWeekGoals) {
        this.currentWeeklyReview.lastWeekGrade = "Last Week's Goals:\n" + lastReview.nextWeekGoals + "\n\nResult:\n";
      }
    }

    this.showWeeklyReview = true;
  }

  closeWeeklyReview() {
    this.showWeeklyReview = false;
  }

  saveWeeklyReview() {
    this.weeklyReviews[this.currentWeeklyReview.weekStartDate] = this.currentWeeklyReview;
    localStorage.setItem('mp_reviews', JSON.stringify(this.weeklyReviews));
    this.showWeeklyReview = false;
  }

  openMonthlyReview() {
    const monthStart = this.getMonthStartDate(this.today);
    const key = this.getDateKey(monthStart);

    if (this.monthlyReviews[key]) {
      this.currentMonthlyReview = this.monthlyReviews[key];
    } else {
      this.currentMonthlyReview = this.getEmptyMonthlyReview();
      this.currentMonthlyReview.monthStartDate = key;

      const lastMonth = new Date(monthStart);
      lastMonth.setMonth(lastMonth.getMonth() - 1);
      const lastKey = this.getDateKey(this.getMonthStartDate(lastMonth));
      const lastReview = this.monthlyReviews[lastKey];

      if (lastReview && lastReview.nextMonthGoals) {
        this.currentMonthlyReview.lastMonthGrade = "Last Month's Goals:\n" + lastReview.nextMonthGoals + "\n\nResult:\n";
      }
    }

    this.showMonthlyReview = true;
  }

  closeMonthlyReview() {
    this.showMonthlyReview = false;
  }

  saveMonthlyReview() {
    this.monthlyReviews[this.currentMonthlyReview.monthStartDate] = this.currentMonthlyReview;
    localStorage.setItem('mp_monthly_reviews', JSON.stringify(this.monthlyReviews));
    this.showMonthlyReview = false;
  }

  // Toggles for Log
  toggleLogFact(key: keyof DailyLog['facts']) {
    // @ts-ignore
    this.todayLog.facts[key] = !this.todayLog.facts[key];
    this.updateLogStatus();
  }

  updateLogStatus() {
    const f = this.todayLog.facts;
    const dayType = this.getDayType(this.today);
    const isEat = dayType === 'EAT';

    // PERFECT: All Core + Day Specific
    // Core: Deep Work, Steps, Post, No Alcohol
    let isPerfect = f.deepWork && f.steps && f.post && f.noAlcohol;

    // Eat Days require Lift
    if (isEat && !f.lift) isPerfect = false;

    if (isPerfect) {
      this.todayLog.status = 'PERFECT';
    } else {
      // Count positive actions for Partial
      let count = 0;
      if (f.deepWork) count++;
      if (f.steps) count++;
      if (f.post) count++;
      if (f.noAlcohol) count++;
      if (isEat && f.lift) count++;

      this.todayLog.status = (count === 0) ? 'MISSED' : 'PARTIAL';
    }
  }

  toggleTomorrow(key: keyof DailyLog['tomorrow']) {
    // @ts-ignore
    this.todayLog.tomorrow[key] = !this.todayLog.tomorrow[key];
  }

  private resetPillarItems() {
    this.pillarItems = { financial: [], physical: [], spiritual: [] };
  }

  private getEmptyWeeklyReview(): WeeklyReview {
    return {
      weekStartDate: '',
      wentWell: '',
      didntGoWell: '',
      nextWeekGoals: '',
      lastWeekGrade: ''
    };
  }

  private getEmptyMonthlyReview(): MonthlyReview {
    return {
      monthStartDate: '',
      wentWell: '',
      didntGoWell: '',
      nextMonthGoals: '',
      lastMonthGrade: ''
    };
  }

  saveSettings() {
    localStorage.setItem('mp_settings', JSON.stringify(this.settings));
    // Save current weight if changed for today
    if (this.showWeightTracking) {
      const key = this.getDateKey(this.today);
      this.weightLog[key] = this.currentWeight; // Simple latest tracking
      localStorage.setItem('mp_weight', JSON.stringify(this.weightLog));
    }

    this.showSettings = false;
    this.generateCalendar(); // Refresh dates
  }

  // --- Helpers ---

  updateFavicon() {
    if (!this.favicon) return;

    const s = this.streak;
    if (s > 0) {
      this.favicon.badge(s);
    } else {
      this.favicon.reset();
    }
  }

  getDayType(date: Date): DayType {
    if (this.settings.weightMode === 'MAINTAIN') return 'EAT';
    if (this.settings.weightMode === 'GAIN') return 'EAT';
    const day = date.getDay();
    if (day === 1 || day === 3 || day === 5) return 'FAST';
    return 'EAT';
  }

  isPerfectDay(state: DailyState | undefined, date: Date): boolean {
    // If Log exists for this day, prioritize it?
    // The visual calendar logic calls this with state. 
    // We should allow state to be sufficient for today's live view.
    if (!state) return false;

    // Core items are mandatory everyday
    if (!state.deepWork || !state.steps || !state.post) return false;

    // Day specific checks
    const dayType = this.getDayType(date);
    const day = date.getDay();

    // Lift required on eat days
    if (dayType === 'EAT' && !state.lift) return false;

    // Weigh In on Sundays
    if (this.showWeightTracking && day === 0 && !state.weighIn) return false;

    return true;
  }

  private getEmptyState(): DailyState {
    return { deepWork: false, steps: false, post: false, lift: false, weighIn: false };
  }

  private getEmptyLog(): DailyLog {
    return {
      date: this.getDateKey(this.today),
      status: 'PARTIAL',
      facts: { deepWork: false, steps: false, lift: false, post: false, noAlcohol: true },
      notes: '',
      tomorrow: {
        dayType: this.getDayType(new Date(this.today.getTime() + 86400000)),
        deepWork: true, steps: true, lift: false, post: true, notes: ''
      }
    };
  }



  private loadData() {
    // History
    const storedHistory = localStorage.getItem('mp_history');
    if (storedHistory) this.history = JSON.parse(storedHistory);

    // Logs
    const storedLogs = localStorage.getItem('mp_logs');
    if (storedLogs) this.logs = JSON.parse(storedLogs);

    // Reviews
    const storedReviews = localStorage.getItem('mp_reviews');
    if (storedReviews) this.weeklyReviews = JSON.parse(storedReviews);

    // Monthly Reviews
    const storedMonthlyReviews = localStorage.getItem('mp_monthly_reviews');
    if (storedMonthlyReviews) this.monthlyReviews = JSON.parse(storedMonthlyReviews);

    // Settings
    const storedSettings = localStorage.getItem('mp_settings');
    if (storedSettings) this.settings = JSON.parse(storedSettings);
    if (!this.settings.weightMode) {
      this.settings.weightMode = 'LOSS';
    }

    const storedSetup = localStorage.getItem('mp_setup_complete');
    if (storedSetup) {
      this.setupComplete = storedSetup === 'true';
    } else if (storedSettings) {
      this.setupComplete = true;
    }

    // Weight
    const storedWeight = localStorage.getItem('mp_weight');
    if (storedWeight) {
      this.weightLog = JSON.parse(storedWeight);
      // Get most recent weight
      const sortedDates = Object.keys(this.weightLog).sort();
      if (sortedDates.length > 0) {
        this.currentWeight = this.weightLog[sortedDates[sortedDates.length - 1]];
      }
    }

    this.loadPlanPillars();
  }

  private loadTodayState() {
    const key = this.getDateKey(this.today);
    if (this.history[key]) {
      this.todayState = this.history[key];
    }
  }

  private initTodayLog() {
    const key = this.getDateKey(this.today);
    if (this.logs[key]) {
      this.todayLog = this.logs[key];
    } else {
      // Pre-populate from state
      this.todayLog = this.getEmptyLog();
      this.todayLog.facts.deepWork = this.todayState.deepWork;
      this.todayLog.facts.steps = this.todayState.steps;
      this.todayLog.facts.post = this.todayState.post;
      this.todayLog.facts.lift = !!this.todayState.lift;
    }
  }

  private saveTodayState() {
    const key = this.getDateKey(this.today);
    this.history[key] = this.todayState;
    localStorage.setItem('mp_history', JSON.stringify(this.history));
    this.generateCalendar();
  }

  private getDateKey(date: Date): string {
    // Return Epoch of Local Midnight
    // This removes timezone offset issues when stringifying
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    return d.getTime().toString();
  }

  private getMonthStartDate(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), 1);
  }

  private getMonthEndDate(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth() + 1, 0);
  }

  private getLogForDate(date: Date): DailyLog | undefined {
    const key = this.getDateKey(date);
    if (this.logs[key]) return this.logs[key];

    const isoKey = new Date(date.getFullYear(), date.getMonth(), date.getDate()).toISOString();
    if (this.logs[isoKey]) return this.logs[isoKey];

    return Object.values(this.logs).find(log => {
      const logDate = isNaN(Number(log.date)) ? new Date(log.date) : new Date(Number(log.date));
      return logDate.toDateString() === date.toDateString();
    });
  }

  private getReviewDateFor(date: Date): Date {
    const reviewDay = new Date(date);
    const todayDay = reviewDay.getDay();
    const targetDay = this.settings.weeklyReviewDay ?? 0;

    let diff = todayDay - targetDay;
    if (diff < 0) diff += 7;

    reviewDay.setDate(reviewDay.getDate() - diff);
    reviewDay.setHours(0, 0, 0, 0);
    return reviewDay;
  }

  private getReviewForDate(reviewDate: Date): WeeklyReview | undefined {
    const key = this.getDateKey(reviewDate);
    if (this.weeklyReviews[key]) return this.weeklyReviews[key];

    const isoKey = reviewDate.toISOString();
    if (this.weeklyReviews[isoKey]) return this.weeklyReviews[isoKey];

    return Object.values(this.weeklyReviews).find(review => {
      const reviewKeyDate = isNaN(Number(review.weekStartDate))
        ? new Date(review.weekStartDate)
        : new Date(Number(review.weekStartDate));
      return reviewKeyDate.toDateString() === reviewDate.toDateString();
    });
  }

  private getMonthlyReviewForDate(reviewDate: Date): MonthlyReview | undefined {
    const key = this.getDateKey(reviewDate);
    if (this.monthlyReviews[key]) return this.monthlyReviews[key];

    const isoKey = reviewDate.toISOString();
    if (this.monthlyReviews[isoKey]) return this.monthlyReviews[isoKey];

    return Object.values(this.monthlyReviews).find(review => {
      const reviewKeyDate = isNaN(Number(review.monthStartDate))
        ? new Date(review.monthStartDate)
        : new Date(Number(review.monthStartDate));
      return reviewKeyDate.toDateString() === reviewDate.toDateString();
    });
  }

  private loadPlanPillars() {
    this.resetPillarItems();
    const storedPlan = localStorage.getItem('mp_five_year_plan');
    if (!storedPlan) {
      this.planPublished = false;
      return;
    }

    try {
      const parsed = JSON.parse(storedPlan);
      const plan = parsed && parsed.goals ? parsed : { goals: Array.isArray(parsed) ? parsed : [], published: false };
      this.planPublished = Boolean(plan.published);
      if (!this.planPublished) return;

      const now = this.today;
      const planStart = plan.publishedAt ? new Date(plan.publishedAt) : now;
      (plan.goals || []).forEach((goal: any) => {
        const yearIndex = this.getPlanYearIndex(planStart, now);
        const year = goal?.years?.[yearIndex];
        if (!year) {
          return;
        }

        const months = Array.isArray(year?.months) ? year.months : [];
        const monthIndex = months.length > 0
          ? Math.min(months.length - 1, this.getPlanMonthIndex(planStart, now))
          : 0;
        const month = months[monthIndex];
        if (!month) {
          return;
        }

        this.addPlanItem(
          month?.pillarLink,
          month?.title,
          this.formatMeta(`Month ${monthIndex + 1}`, goal?.title, yearIndex)
        );

        const weeks = Array.isArray(month?.weeks) ? month.weeks : [];
        const weekIndex = weeks.length > 0
          ? Math.min(weeks.length - 1, this.getPlanWeekIndex(planStart, now))
          : 0;
        const week = weeks[weekIndex];
        if (!week) {
          return;
        }
        this.addPlanItem(
          week?.pillarLink,
          week?.title,
          this.formatMeta(`Week ${weekIndex + 1}`, goal?.title, yearIndex)
        );
      });
    } catch {
      this.planPublished = false;
    }
  }

  private addPlanItem(pillar: DashboardPillar | undefined, title: string | undefined, meta: string) {
    if (!pillar || !title) return;
    const trimmed = title.trim();
    if (!trimmed) return;
    this.pillarItems[pillar].push({ title: trimmed, meta });
  }

  private formatMeta(scope: string, goalTitle: string | undefined, yearIndex: number): string {
    const goal = goalTitle && goalTitle.trim() ? goalTitle.trim() : 'Untitled goal';
    return `${scope} • Year ${yearIndex + 1} • ${goal}`;
  }

  private getPlanYearIndex(planStart: Date, now: Date): number {
    const monthsSinceStart = this.getMonthsBetween(planStart, now);
    const index = Math.floor(monthsSinceStart / 12);
    if (index < 0) return 0;
    if (index > 4) return 4;
    return index;
  }

  private getPlanMonthIndex(planStart: Date, now: Date): number {
    const monthsSinceStart = this.getMonthsBetween(planStart, now);
    const monthInYear = monthsSinceStart % 12;
    return Math.min(2, Math.floor(monthInYear / 4));
  }

  private getPlanWeekIndex(planStart: Date, now: Date): number {
    const daysSinceStart = Math.floor((now.getTime() - planStart.getTime()) / 86400000);
    const weeksSinceStart = Math.max(0, Math.floor(daysSinceStart / 7));
    const weeksInBlock = weeksSinceStart % 4;
    return Math.min(4, weeksInBlock);
  }

  private getMonthsBetween(start: Date, end: Date): number {
    const yearDiff = end.getFullYear() - start.getFullYear();
    const monthDiff = end.getMonth() - start.getMonth();
    const total = yearDiff * 12 + monthDiff;
    return Math.max(0, total);
  }


  private generateCalendar() {
    const year = this.currentMonth.getFullYear();
    const month = this.currentMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);

    const days: CalendarDay[] = [];
    let startPadding = firstDay.getDay() - 1;
    if (startPadding < 0) startPadding = 6;

    // Padding
    for (let i = 0; i < startPadding; i++) {
      const d = new Date(year, month, 1 - (startPadding - i));
      days.push(this.createDay(d, false));
    }
    // Days of month
    for (let i = 1; i <= lastDay.getDate(); i++) {
      const d = new Date(year, month, i);
      days.push(this.createDay(d, true));
    }
    this.calendarDays = days;
  }

  private createDay(date: Date, inMonth: boolean): CalendarDay {
    // Force date to local midnight for consistent comparisons
    const localDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const dateStr = this.getDateKey(localDate);
    const todayStr = this.getDateKey(this.today);

    const misogiDate = new Date(this.settings.misogiDate);

    const isToday = dateStr === todayStr;
    const isPast = localDate.getTime() < this.today.getTime();
    const isFuture = localDate.getTime() > this.today.getTime();

    // Misogi check (month/day match)
    const isMisogi = localDate.getMonth() === misogiDate.getMonth() && localDate.getDate() === misogiDate.getDate();

    // For today, use live todayState; otherwise use stored history
    const state = isToday ? this.todayState : this.history[dateStr];
    const log = this.logs[dateStr];

    // Perfect check: Log takes precedence, then calculated state
    const isPerfect = log ? (log.status === 'PERFECT') : this.isPerfectDay(state, localDate);

    return {
      date: localDate,
      isToday,
      isPast,
      isFuture,
      dayType: this.getDayType(localDate),
      inMonth,
      state: state,
      log,
      isWeighInDay: this.showWeightTracking && localDate.getDay() === 0,
      isMisogi,
      isPerfect
    };
  }
}
