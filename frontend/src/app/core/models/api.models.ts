export type SkillCategory =
  | 'tech' | 'design' | 'languages' | 'diy'
  | 'daily_life' | 'academic' | 'music_arts' | 'career';
export type SkillLevel = 'beginner' | 'intermediate' | 'advanced';
export type SkillMode = 'online' | 'in_person' | 'both';
export type SessionStatus = 'pending' | 'accepted' | 'declined' | 'completed' | 'cancelled';

export interface Skill { id: number; name: string; category: SkillCategory; }

export interface UserSkill {
  skillId: number;
  type: 'teach' | 'learn';
  level: SkillLevel;
  mode: SkillMode;
  skill?: Skill;
}

export interface PublicUser {
  id: number;
  name: string;
  bio?: string | null;
  university?: string | null;
  year?: number | null;
  city?: string | null;
  skills: UserSkill[];
  averageRating: number | null;
  reviewCount: number;
  avatarUrl: string | null;
}
export interface User extends  Omit<PublicUser, 'averageRating' | 'reviewCount'>{ email: string; }

export interface AuthResponse { token: string; user: User; }
export interface RegisterRequest { name: string; email: string; password: string; }
export interface LoginRequest { email: string; password: string; }

export interface PaginatedUsers { items: PublicUser[]; page: number; pageSize: number; total: number; }

export interface AvailabilityWindow { weekday: number; startTime: string; endTime: string; }
export interface TimeRange { startAt: string; endAt: string; }
export interface TeacherAvailability { windows: AvailabilityWindow[]; busy: TimeRange[]; }

export interface UserSummary { id: number; name: string;  avatarUrl: string | null; }
export interface Session {
  id: number;
  teacher: UserSummary;
  learner: UserSummary;
  skill: Skill;
  startAt: string;
  endAt: string;
  status: SessionStatus;
  message?: string | null;
  meetingLink?: string | null;
  createdAt: string;
  hasReview: boolean;
}
export interface CreateSessionRequest {
  teacherId: number;
  skillId: number;
  startAt: string;
  durationMinutes: 30 | 60 | 90 | 120;
  message?: string | null;
}

export interface ApiError { message: string; details?: { field: string; message: string }[]; }


export interface UpdateProfileRequest {
  name: string;
  bio?: string | null;
  university?: string | null;
  year?: number | null;
  city?: string | null;
  skills: { skillId: number; type: 'teach' | 'learn'; level: SkillLevel; mode: SkillMode }[];
}

export interface Match {
  user: PublicUser;
  score: number;
  theyTeachMe: Skill[];
  iTeachThem: Skill[];
}

export interface ChatUser { id: number; name: string; online: boolean; avatarUrl: string | null; }

export interface Message {
  id: number;
  conversationId: number;
  senderId: number;
  body: string;
  createdAt: string;
  readAt: string | null;
}

export interface ConversationSummary {
  id: number;
  otherUser: ChatUser;
  lastMessage: Message | null;
  unreadCount: number;
  updatedAt: string;
}

export interface ReadEvent { conversationId: number; readerId: number; readAt: string; }
export interface TypingEvent { conversationId: number; userId: number; isTyping: boolean; }
export interface PresenceEvent { userId: number; online: boolean; }

export interface AvailabilityRequest { windows: AvailabilityWindow[]; }


export type ReviewTag = 'clear_explanations' | 'patient' | 'well_prepared' | 'friendly' | 'flexible' | 'practical';

export interface Review {
  id: number;
  sessionId: number;
  rating: number;
  comment: string | null;
  tags: ReviewTag[];
  createdAt: string;
  learner: UserSummary;
  skill: Skill;
}
export interface CreateReviewRequest { rating: number; comment?: string | null; tags?: ReviewTag[]; }
export interface PaginatedReviews { items: Review[]; page: number; pageSize: number; total: number; }


export interface TopTeacher { user: PublicUser; score: number; }
export interface RecommendedUser { user: PublicUser; score: number; matchScore: number; }

export interface AvatarResponse { avatarUrl: string | null; }