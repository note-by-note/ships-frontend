// Mirrors the shapes returned by the API in `api/src/routes/{forms,applications}.ts`.
// Kept hand-written rather than generated: the surface is small, and a wrong
// field here should fail at the type level rather than at runtime.

export type FormKind = 'mentee' | 'mentor' | 'job';
export type FormStatus = 'draft' | 'published' | 'closed' | 'archived';

export type QuestionType =
  | 'short_text'
  | 'long_text'
  | 'email'
  | 'phone'
  | 'url'
  | 'number'
  | 'date'
  | 'select'
  | 'multi_select'
  | 'radio'
  | 'checkbox'
  | 'scale'
  | 'statement';

export type OptionPreset =
  | 'instruments'
  | 'mentor_instruments'
  | 'partner_schools'
  | 'experience_levels'
  | 'age_groups'
  | 'languages'
  | 'availability_days'
  | 'availability_times'
  | 'formats'
  | 'weekdays'
  | 'genres';

export interface QuestionOption {
  value: string;
  label: string;
}

export interface VisibilityRule {
  questionKey: string;
  equals: string[];
}

export interface FormQuestion {
  key: string;
  type: QuestionType;
  label: string;
  help: string;
  placeholder: string;
  required: boolean;
  minLength: number | null;
  maxLength: number | null;
  min: number | null;
  max: number | null;
  maxSelections: number | null;
  optionsPreset: OptionPreset | null;
  options: QuestionOption[];
  visibleWhen: VisibilityRule | null;
}

export interface FormSection {
  key: string;
  title: string;
  description: string;
  questions: FormQuestion[];
}

export interface ApplicationForm {
  id: string;
  slug: string;
  title: string;
  kind: FormKind;
  description: string;
  status: FormStatus;
  version: number;
  accepting: boolean;
  /** Starting this application needs a code from the team. */
  requiresCode?: boolean;
  settings: {
    successMessage: string;
    closedMessage: string;
    allowDrafts: boolean;
    /** Only sent to people who edit forms. Empty means anyone can apply. */
    accessCode?: string;
  };
  opensAt: string | null;
  closesAt: string | null;
  sections: FormSection[];
}

export interface FormListing {
  id: string;
  slug: string;
  title: string;
  kind: FormKind;
  status: FormStatus;
  version: number;
  accepting: boolean;
  /** Open, but only to people with the form's access code. */
  requiresCode?: boolean;
  sectionCount: number;
  questionCount: number;
  submissionCount: number;
  updatedAt: string;
}

export interface OpenForm {
  slug: string;
  title: string;
  kind: FormKind;
  description: string;
  requiresCode?: boolean;
}

export type ApplicationStatus =
  | 'draft'
  | 'submitted'
  | 'under_review'
  | 'accepted'
  | 'waitlisted'
  | 'rejected'
  | 'withdrawn';

/** A value is whatever the question's type produces; see the API's validator. */
export type AnswerValue = string | string[] | number | boolean | null;

export interface Answer {
  sectionKey: string;
  questionKey: string;
  value: AnswerValue;
}

export interface Application {
  id: string;
  formSlug: string;
  formKind: FormKind;
  formVersion: number;
  status: ApplicationStatus;
  answers: Answer[];
  lastSectionKey: string | null;
  submittedAt: string | null;
  /** Student applications: the mentor the student asked to learn with. */
  requestedMentor: { id: string; name: string; slug: string } | null;
  /** True once staff accepted the application and the request went to that mentor. */
  mentorRequestSent: boolean;
  updatedAt: string;
  createdAt: string;
}

/** The frozen copy of the form an application was answering. */
export interface FormSnapshot {
  title: string;
  kind: FormKind;
  version: number;
  sections: {
    key: string;
    title: string;
    description: string;
    questions: {
      key: string;
      type: QuestionType;
      label: string;
      help: string;
      required: boolean;
      options: QuestionOption[];
    }[];
  }[];
}

export interface ReviewNote {
  id: string;
  authorName: string;
  body: string;
  createdAt: string;
}

export interface ApplicationDetail extends Application {
  applicant: string | null;
  applicantName: string;
  applicantEmail: string;
  /** Whether the applicant has accepted the current Code of Conduct. */
  conductAccepted?: boolean;
  /** Student applications: their parent or guardian's consent. */
  consent?: ConsentState | null;
  formSnapshot: FormSnapshot | null;
  decision: {
    status: string | null;
    decidedAt: string | null;
    decidedBy: string | null;
    reason: string;
  };
  notes: ReviewNote[];
}

export interface ApplicationListing {
  id: string;
  formSlug: string;
  formKind: FormKind;
  status: ApplicationStatus;
  applicantName: string;
  applicantEmail: string;
  submittedAt: string | null;
  updatedAt: string;
  noteCount: number;
  isTest?: boolean;
  requestedMentorName?: string | null;
}

export type StaffRole = 'admin' | 'tech' | 'outreach' | 'marketing';
export type UserRole = 'student' | 'mentor' | 'parent' | StaffRole;

/** Mirrors `ships-api/src/util/permissions.ts`. */
export type Permission =
  | 'roles.manage'
  | 'users.view'
  | 'users.manage'
  | 'mentors.view'
  | 'mentors.manage'
  | 'forms.manage'
  | 'applications.review'
  | 'stats.view'
  | 'testing.use'
  | 'messages.review'
  | 'resources.manage'
  | 'hours.approve'
  | 'team.manage'
  | 'announcements.manage'
  | 'access.manage'
  | 'homeVideo.manage';

export const STAFF_ROLES: StaffRole[] = ['admin', 'tech', 'outreach', 'marketing'];

export const ROLE_LABELS: Record<UserRole, string> = {
  student: 'Student',
  mentor: 'Mentor',
  parent: 'Parent or guardian',
  admin: 'Admin',
  tech: 'Tech',
  outreach: 'Outreach',
  marketing: 'Marketing',
};

export interface AccountUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  active: boolean;
  createdAt: string;
  isStaff: boolean;
  permissions: Permission[];
  isTest: boolean;
  /** A mentor or volunteer who takes lessons too (students always do). */
  alsoStudent?: boolean;
  mentorProfile?: { id: string; name: string; slug: string } | null;
  /** Whether they've accepted the current Code of Conduct and Terms of Use. */
  agreements?: { conduct: boolean; conductAcceptedAt: string | null; terms: boolean };
}

/** A student's parent or guardian consent, as the student and staff see it. */
export interface ConsentState {
  state: 'not_needed' | 'needed' | 'given';
  givenAt: string | null;
  guardianName: string | null;
  relationship: string | null;
  /** The language of the consent page they agreed on: 'en', 'es', 'fr' or 'zh'. */
  language: string | null;
  linkSent: boolean;
  emailedAt: string | null;
}

export interface DirectoryUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  active: boolean;
  isTest?: boolean;
  lastLoginAt?: string | null;
  createdAt: string;
  mentorProfile: { id: string; name: string; slug: string } | null;
  /** A mentor or volunteer who takes lessons too. */
  alsoStudent?: boolean;
}

export interface MentorProfile {
  id: string;
  name: string;
  slug: string;
  pronouns?: string;
  location?: string;
  timeZone?: string;
  instruments: string[];
  languages: string[];
  experienceLevels: string[];
  ageGroups: string[];
  formats: string[];
  availability: { days: string[]; times: string[] };
  genres: string[];
  experienceHeadline?: string;
  yearsTeaching?: number;
  shortBio?: string;
  teachingPhilosophy?: string;
  about?: string;
  whatToExpect?: string[];
  pageTheme?: PageTheme;
  photoPath?: string | null;
  pendingPhoto?: boolean;
  photoDeclinedReason?: string | null;
  favoriteMusic?: string;
  sampleUrl?: string;
  responseTime?: string;
  acceptingStudents: boolean;
  published: boolean;
  verified: boolean;
  isTest?: boolean;
  screening?: { backgroundCheckCleared?: boolean; childSafetyCertified?: boolean; note?: string };
  account?: { id: string; name: string; email: string } | null;
  /** Staff area only, for people who can manage mentors. */
  students?: MatchedStudent[];
  pendingRequests?: number;
  /** Set when staff removed this mentor from the program. */
  removal?: { at: string; byName: string; reason: string; account: { name: string; email: string } | null } | null;
}

/** A student's weekly time, on the clock it was agreed in. */
export interface MatchedLesson {
  day: Weekday;
  start: string;
  durationMinutes: number;
  timeZone: string;
}

/** Someone a mentor teaches, as staff see it. */
export interface MatchedStudent {
  pairingId: string;
  name: string;
  instrument: string;
  since: string;
  lesson: MatchedLesson | null;
}

export type PageTheme = 'sky' | 'gold' | 'sage' | 'coral' | 'mist';

export interface MentorReview {
  id: string;
  authorName: string;
  authorRole?: string;
  rating: number;
  body: string;
}

/** `GET /mentors/:slug`: the public page. Open times only, never booked ones. */
export interface PublicMentor extends Omit<MentorProfile, 'account'> {
  openSchedule: ScheduleDay[];
  reviews: MentorReview[];
}

export interface MentorListing {
  id: string;
  name: string;
  slug: string;
  instruments: string[];
  published: boolean;
  verified: boolean;
  acceptingStudents: boolean;
  backgroundCheckCleared: boolean;
  isTest: boolean;
  account: { id: string; name: string; email: string } | null;
  removedAt: string | null;
  /** Who they're matched with. Missing for staff who can only read profiles. */
  students?: MatchedStudent[];
  pendingRequests?: number;
  updatedAt: string;
}

export interface MatchRequest {
  id: string;
  /** Set when it came from an accepted student application. */
  application?: string | null;
  /** Set when staff suggested this match from the Matching page. */
  matchedBy?: string | null;
  status: 'pending' | 'accepted' | 'declined' | 'withdrawn' | 'ended';
  instrument: string;
  format?: string;
  preferredDays?: string[];
  preferredTimes?: string[];
  timeZone?: string;
  message?: string;
  requester?: { name: string; email: string; phone?: string };
  student?: { firstName?: string; ageGroup?: string; experienceLevel?: string };
  createdAt: string;
  respondedAt?: string | null;
}

export interface OwnMatchRequest {
  id: string;
  status: MatchRequest['status'];
  instrument: string;
  createdAt: string;
  respondedAt: string | null;
  mentor: { id: string; name: string; slug: string } | null;
}

export interface TestAccount {
  id: string;
  name: string;
  email: string;
  role: 'student' | 'mentor' | 'parent';
  alsoStudent: boolean;
  mentorProfile: { id: string; name: string; slug: string } | null;
  applicationCount: number;
  /** For a parent, the children they follow; for a student, the parents following them. */
  linked: { id: string; name: string }[];
  /** Received, for a mentor; sent, for a student. */
  matchRequestCount: number;
  requestsSent: number;
  createdAt: string;
}

export interface Options {
  instruments: string[];
  languages: string[];
  experienceLevels: string[];
  ageGroups: string[];
  formats: string[];
  availabilityDays: string[];
  availabilityTimes: string[];
  genres: string[];
  pageThemes?: PageTheme[];
}

export interface StaffOverview {
  applications: { byStatus: Record<string, number>; byKind: Record<string, number> };
  openForms: number;
  mentors: { total: number; published: number; accepting: number };
  accounts: Record<string, number>;
  matchRequests: Record<string, number>;
  /** Whether the API has SMTP settings, i.e. absence emails actually go out. */
  emailConfigured: boolean;
  /** What's waiting for staff. `contact` is 0 for anyone who can't see contact messages. */
  waiting?: { photos: number; hours: number; reports: number; toMatch?: number; contact?: number };
  /** Sent student applications per school picked on the form. */
  studentsBySchool?: { school: string; count: number }[];
}

/** Someone under "Meet the team" on the About page. */
export interface TeamMember {
  id: string;
  name: string;
  role: string;
  about: string;
  /** Their picture, relative to the API root (use apiUrl), or null for initials. */
  photoPath: string | null;
  order: number;
}

// --- Matching (staff) ---------------------------------------------------------------

export interface MatchingStudent {
  applicationId: string;
  name: string;
  instrument: string | null;
  experienceLevel: string | null;
  ageGroup: string | null;
  availability: string[];
  languages: string[];
  school: string;
  goals: string;
  acceptedAt: string;
  isTest: boolean;
  consent?: ConsentState['state'];
}

export interface MentorSuggestion {
  mentorId: string;
  name: string;
  slug: string;
  reasons: string[];
}

export interface MatchingBoard {
  needsMentor: (MatchingStudent & { declined: string[]; suggestions: MentorSuggestion[] })[];
  waiting: (MatchingStudent & { requestId: string; mentor: string; since: string; byStaff: boolean })[];
  /** Everyone matched with a mentor now. */
  matched: MatchedPair[];
}

export interface MatchedPair {
  pairingId: string;
  student: string;
  mentor: string;
  mentorId: string;
  instrument: string;
  since: string;
  lesson: MatchedLesson | null;
  isTest: boolean;
}

// --- Contact messages, and who can open what (staff) ----------------------------------

/** Something sent from the contact page or the partner form. */
export interface ContactMessage {
  id: string;
  kind: 'contact' | 'partner';
  name: string;
  email: string;
  topic: string;
  message: string;
  partner: { kind: string; organization: string; role: string; place: string; ways: string[] } | null;
  createdAt: string;
  /** You haven't opened it yet. */
  isNew: boolean;
  doneAt: string | null;
  doneByName: string;
}

/** Staff pages the private password can protect. Mirrors `ships-api/src/schema/siteSettings.ts`. */
export type PrivateArea = 'reports' | 'messages' | 'applications' | 'contact' | 'people';

export interface PrivateStatus {
  passwordSet: boolean;
  protected: PrivateArea[];
  /** Areas that need the password from you right now. */
  locked: PrivateArea[];
  unlockedUntil: string | null;
}

export interface AccessSettings {
  contact: { roles: StaffRole[]; people: string[] };
  private: { passwordSet: boolean; areas: PrivateArea[]; changedAt: string | null; changedByName: string };
  staff: { id: string; name: string; email: string; role: StaffRole }[];
}

/** The video at the top of the home page. */
export interface HomeVideo {
  youtubeId: string;
  title: string;
  instagramUrl: string | null;
}

export interface HomeVideoSettings {
  video: HomeVideo | null;
  changedAt: string | null;
  changedByName: string;
}

export interface PartnerSchool {
  id: string;
  name: string;
  active: boolean;
}

// --- Photos ------------------------------------------------------------------------------

export interface PhotoState {
  /** The approved photo, relative to the API root (use apiUrl), or null. */
  photoPath: string | null;
  pendingPhoto: boolean;
  photoDeclinedReason: string | null;
}

export interface PendingPhoto {
  mentorId: string;
  name: string;
  slug: string;
  isTest: boolean;
  uploadedAt: string | null;
  replacesPhoto: boolean;
}

// --- Messages ----------------------------------------------------------------------------

export interface ChatMessage {
  id: string;
  senderSide: 'mentor' | 'student';
  mine: boolean;
  body: string;
  createdAt: string;
  readAt: string | null;
  reported: boolean;
  report?: { reason: string; at: string; resolvedAt: string | null } | null;
}

export interface Conversation {
  pairingId: string;
  side: 'mentor' | 'student';
  instrument: string;
  with: string;
  withPhotoPath: string | null;
  lastMessage: ChatMessage | null;
  unread: number;
}

export interface ConversationThread {
  pairingId: string;
  side: 'mentor' | 'student';
  with: string;
  withPhotoPath: string | null;
  messages: ChatMessage[];
  hasMore: boolean;
}

export interface ReviewedConversation {
  pairingId: string;
  mentor: string;
  student: string;
  instrument: string;
  messages: number;
  lastMessageAt: string;
  openReports: number;
}

// --- Teams -------------------------------------------------------------------------------

/** Mentors, and each staff role. Team resources and team messages are shared by team. */
export type Team = 'mentors' | 'admin' | 'tech' | 'outreach' | 'marketing';

export const TEAM_LABELS: Record<Team, string> = {
  mentors: 'Mentors',
  admin: 'Admin',
  tech: 'Tech',
  outreach: 'Outreach',
  marketing: 'Marketing',
};

export const ALL_TEAMS = Object.keys(TEAM_LABELS) as Team[];

/** "Tech, Outreach and Sam Lee": who is in a team conversation. */
export function teamListLabel(teams: Team[], people: string[] = []): string {
  const names = [...ALL_TEAMS.filter((team) => teams.includes(team)).map((team) => TEAM_LABELS[team]), ...people];
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : (names[0] ?? '');
}

/** `GET /team-messages/:id` and the list: one message in a team conversation. */
export interface TeamMessage {
  id: string;
  /** A message, or a note that someone added teams (`body` lists them). */
  kind: 'message' | 'teams-added';
  senderName: string;
  /** The team they wrote for; null when they wrote as themselves. */
  senderTeam: Team | null;
  mine: boolean;
  /** Empty when the message is just an image. */
  body: string;
  /** Load it from `/team-messages/:threadId/images/:id`. */
  hasImage: boolean;
  /** The message this one answers, shortened, shown quoted above it. */
  replyTo: { id: string; senderName: string; mine: boolean; body: string } | null;
  createdAt: string;
}

export interface TeamThreadSummary {
  id: string;
  subject: string;
  teams: Team[];
  /** People in it by name, not through a team. */
  people: string[];
  lastMessage: TeamMessage | null;
  lastMessageAt: string;
  /** False when an admin is reading a conversation they aren't in. */
  member: boolean;
  unread: number;
}

export interface TeamThreadsMeta {
  unread: number;
  myTeams: Team[];
  /** The teams this person can write for when starting a conversation. */
  fromChoices: Team[];
  canWriteToMentors: boolean;
  canReviewAll: boolean;
}

export interface TeamThread {
  id: string;
  subject: string;
  teams: Team[];
  people: string[];
  member: boolean;
  /** The team their replies are shown under, if any. */
  writingFor: Team | null;
  createdAt: string;
  messages: TeamMessage[];
  hasMore: boolean;
}

// --- Announcements and important dates ---------------------------------------------------

/** Who an announcement or date is for: students, and each team. */
export type Audience = 'students' | Team;

export const AUDIENCE_LABELS: Record<Audience, string> = { students: 'Students', ...TEAM_LABELS };

export interface Announcement {
  id: string;
  kind: 'announcement' | 'date';
  title: string;
  body: string;
  audience: Audience[];
  link: { url: string; label: string } | null;
  pinned: boolean;
  /** Announcements: the last day it shows, "YYYY-MM-DD". */
  showUntil: string | null;
  /** Important dates: the day (and last day of a range), "YYYY-MM-DD". */
  date: string | null;
  endDate: string | null;
  time: string;
  createdAt: string;
  updatedAt: string;
  /** Only for people who manage announcements. */
  authorName?: string;
}

export interface AnnouncementFeed {
  announcements: Announcement[];
  dates: Announcement[];
}

export interface AnnouncementFeedMeta {
  unseen: number;
  seenAt: string | null;
  canManage: boolean;
}

// --- Resources ---------------------------------------------------------------------------

export type ResourceTeam = Team;

export interface SharedResource {
  id: string;
  title: string;
  note: string;
  kind: 'file' | 'link';
  url: string | null;
  file: { name: string; size: number; contentType: string } | null;
  scope: 'pairing' | 'team';
  /** For a team resource, the teams that see it. Empty = everyone on the team. */
  teams?: ResourceTeam[];
  createdBy: string;
  mine: boolean;
  canDelete: boolean;
  sharedWith: { pairingId: string; mentor: string; student: string }[];
  createdAt: string;
}

// --- Lesson notes ------------------------------------------------------------------------

export interface LessonNote {
  id: string;
  date: string;
  summary: string;
  practice: { id: string; text: string; done: boolean }[];
  /** How it went, written for the family. */
  feedback: string;
  /** Whether the student's linked parents can see this note. */
  shareWithParents: boolean;
  createdAt: string;
  updatedAt: string;
}

// --- Volunteer hours ---------------------------------------------------------------------

export type HoursStatus = 'pending' | 'approved' | 'declined';

export interface HoursEntry {
  id: string;
  userName: string;
  date: string;
  minutes: number;
  activity: string;
  description: string;
  status: HoursStatus;
  reviewerName: string | null;
  reviewedAt: string | null;
  reviewNote: string;
  createdAt: string;
}

export interface Paged<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    pages: number;
    hasMore: boolean;
    statusCounts?: Record<string, number>;
  };
}

// --- Lessons (see ships-api/src/routes/lessons.ts) ---------------------------------

export type Weekday = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';

export interface LessonRules {
  windows: Record<Weekday, { start: string; end: string }>;
  blockMinutes: number;
  durations: number[];
}

export interface ScheduleDay {
  day: Weekday;
  slots: string[];
}

export interface LessonSlot {
  id: string;
  day: Weekday;
  start: string;
  durationMinutes: number;
  timeZone: string;
  status: 'proposed' | 'confirmed' | 'declined' | 'replaced' | 'withdrawn';
  proposedBy: 'mentor' | 'student';
  note: string;
  createdAt: string;
}

export interface AbsenceNotice {
  id: string;
  date: string;
  reporterSide: 'mentor' | 'student';
  /** Sent by the student's parent or guardian on their behalf. */
  byParent?: boolean;
  message: string;
  acknowledgedAt: string | null;
  createdAt?: string;
}

export interface Pairing {
  id: string;
  side: 'mentor' | 'student';
  /** The student is under 18 and their parent hasn't given consent yet. */
  waitingForConsent?: boolean;
  instrument: string;
  mentor: { id: string; name: string };
  student: { id: string; name: string };
  studentContact: { name?: string; email?: string } | null;
  timeZone: string;
  schedule: ScheduleDay[];
  busy: { day: Weekday; start: string; durationMinutes: number }[];
  lesson: LessonSlot | null;
  proposal: LessonSlot | null;
  absences: AbsenceNotice[];
  /** The video call link the mentor set, or null. */
  meetingUrl: string | null;
  /** The next few lessons, soonest first. */
  upcoming: LessonEvent[];
  /** The last few lessons, newest first. */
  recent: LessonEvent[];
  /** The last 12 weeks. */
  attendance: AttendanceCounts;
}

export type AttendanceStatus = 'held' | 'student_missed' | 'mentor_missed' | 'cancelled';

export interface Homework {
  id: string;
  title: string;
  details: string;
  /** YYYY-MM-DD, or null. */
  dueDate: string | null;
  status: 'assigned' | 'done';
  doneAt: string | null;
  createdAt: string;
}

/** `GET /parent/children`: one linked child, as their parent sees them. */
export interface ParentChild {
  id: string;
  name: string;
  firstName: string;
  isTest: boolean;
  consent: { state: 'not_needed' | 'needed' | 'given'; givenAt: string | null; guardianName: string | null };
  application: { status: ApplicationStatus; submittedAt: string | null } | null;
  waitingForMentor: boolean;
  lessons: {
    id: string;
    instrument: string;
    mentorName: string | null;
    /** The mentor's public page, if it's published. */
    mentorSlug: string | null;
    weekly: { day: Weekday; start: string; durationMinutes: number; timeZone: string } | null;
    timeBeingArranged: boolean;
    /** The last few lessons, newest first. */
    recent: { date: string; startsAt: string; status: AttendanceStatus | null }[];
    homeworkLast30Days: { due: number; onTime: number };
    /** The mentor's latest notes shared with parents, newest first. */
    notes: { id: string; date: string; summary: string; feedback: string; practice: { text: string; done: boolean }[] }[];
    upcoming: {
      date: string;
      startsAt: string;
      endsAt: string;
      cancelledBy: string | null;
      childCantMake: boolean;
      /** This parent's own "can't make it" notice, which they can take back. */
      myNoticeId: string | null;
    }[];
    attendance: AttendanceCounts;
    homework: Homework[];
  }[];
  importantDates: { id: string; title: string; date: string; endDate: string | null; time: string }[];
}

/** `GET /me/parents`: the parent accounts following a student. */
export interface LinkedParent {
  id: string;
  name: string;
  email: string;
  via: 'consent' | 'invite';
  linkedAt: string;
}

export interface AttendanceCounts {
  held: number;
  student_missed: number;
  mentor_missed: number;
  cancelled: number;
  unmarked: number;
}

/** One dated lesson, from a weekly lesson time. */
export interface LessonEvent {
  /** `${matchId}:${date}` */
  id: string;
  matchId: string;
  side: 'mentor' | 'student';
  instrument: string;
  /** The other person in the pairing. */
  withName: string;
  /** YYYY-MM-DD in the mentor's time zone. */
  date: string;
  start: string;
  durationMinutes: number;
  timeZone: string;
  /** Exact moments, ISO. */
  startsAt: string;
  endsAt: string;
  meetingUrl: string | null;
  /** What the mentor marked. */
  attendance: { status: AttendanceStatus; note: string } | null;
  /** The mark, or "cancelled" when someone said ahead of time they couldn't come. */
  status: AttendanceStatus | null;
  notices: { side: 'mentor' | 'student'; message: string }[];
}

export interface CalendarDate {
  id: string;
  title: string;
  body: string;
  date: string;
  endDate: string | null;
  time: string;
  link: { url: string; label: string } | null;
}

export interface CalendarHours {
  id: string;
  date: string;
  minutes: number;
  activity: string;
  status: 'pending' | 'approved' | 'declined';
}

export interface CalendarData {
  lessons: LessonEvent[];
  dates: CalendarDate[];
  hours: CalendarHours[];
}

export interface AttendanceOverview {
  weeks: number;
  totals: AttendanceCounts;
  pairings: {
    id: string;
    instrument: string;
    mentor: { name: string; slug: string | null };
    student: { name: string };
    isTest: boolean;
    lesson: { day: Weekday; start: string; durationMinutes: number; timeZone: string } | null;
    counts: AttendanceCounts;
    recent: { date: string; status: AttendanceStatus | null }[];
    lastHeld: string | null;
  }[];
}
