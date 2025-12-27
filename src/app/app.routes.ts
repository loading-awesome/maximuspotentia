import { Routes } from '@angular/router';
import { DashboardComponent } from './dashboard/dashboard.component';
import { ExplainerComponent } from './explainer/explainer.component';
import { SetupComponent } from './setup/setup.component';

export const routes: Routes = [
    { path: '', component: DashboardComponent },
    { path: 'setup', component: SetupComponent },
    { path: 'explainer', component: ExplainerComponent }
];
