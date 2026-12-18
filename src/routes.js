import StartView from './views/StartView.vue'
import WorkoutView from './views/WorkoutView.vue'
import HistoryView from './views/HistoryView.vue'
import HistoryDetailView from './views/HistoryDetailView.vue'
import ProgressView from './views/ProgressView.vue'
import BodyView from './views/BodyView.vue'
import BodyEntryView from './views/BodyEntryView.vue'
import SettingsView from './views/SettingsView.vue'
import ExercisesView from './views/ExercisesView.vue'
import ExerciseDetailView from './views/ExerciseDetailView.vue'
import ExerciseFormView from './views/ExerciseFormView.vue'
import PlansView from './views/PlansView.vue'
import PlanDetailView from './views/PlanDetailView.vue'
import PlanEditView from './views/PlanEditView.vue'

export const routes = [
  {
    path: '/',
    name: 'start',
    component: StartView,
    meta: { title: 'Start', icon: '🏠' },
  },
  { path: '/training/:id', name: 'training', component: WorkoutView, meta: { nav: false } },
  {
    path: '/oefeningen',
    name: 'oefeningen',
    component: ExercisesView,
    meta: { title: 'Oefeningen', icon: '🏋️' },
  },
  { path: '/oefeningen/nieuw', name: 'oefening-nieuw', component: ExerciseFormView, meta: { nav: false } },
  { path: '/oefeningen/:id', name: 'oefening', component: ExerciseDetailView, meta: { nav: false } },
  { path: '/oefeningen/:id/bewerken', name: 'oefening-bewerken', component: ExerciseFormView, meta: { nav: false } },
  {
    path: '/schemas',
    name: 'schemas',
    component: PlansView,
    meta: { title: "Schema's", icon: '📋' },
  },
  { path: '/schemas/nieuw', name: 'schema-nieuw', component: PlanEditView, meta: { nav: false } },
  { path: '/schemas/:id', name: 'schema', component: PlanDetailView, meta: { nav: false } },
  { path: '/schemas/:id/bewerken', name: 'schema-bewerken', component: PlanEditView, meta: { nav: false } },
  {
    path: '/geschiedenis',
    name: 'geschiedenis',
    component: HistoryView,
    meta: { title: 'Geschiedenis', icon: '🕒' },
  },
  { path: '/geschiedenis/:id', name: 'geschiedenis-detail', component: HistoryDetailView, meta: { nav: false } },
  {
    path: '/voortgang',
    name: 'voortgang',
    component: ProgressView,
    meta: { title: 'Voortgang', icon: '📈' },
  },
  {
    path: '/lichaam',
    name: 'lichaam',
    component: BodyView,
    meta: { title: 'Lichaam', icon: '📏' },
  },
  { path: '/lichaam/nieuw', name: 'lichaam-nieuw', component: BodyEntryView, meta: { nav: false } },
  { path: '/lichaam/:date', name: 'lichaam-datum', component: BodyEntryView, meta: { nav: false } },
  {
    path: '/instellingen',
    name: 'instellingen',
    component: SettingsView,
    meta: { title: 'Instellingen', icon: '⚙️', desktopOnly: true },
  },
]
