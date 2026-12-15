export type Role = 'student' | 'admin' | 'content_manager' | 'super_admin';
export type Profile = {
  id: string; email: string; full_name: string; student_id: string; role: Role; status: 'active' | 'deactivated';
  target_score: number | null; intended_course: string | null; intended_institution: string | null;
  onboarding_complete: boolean; avatar_url: string | null; last_login_at: string | null; last_activity_at: string | null; created_at: string;
};
export type SubjectRow = { id: string; slug: string; name: string; position: number; };
export type Topic = { id: string; subject_id: string; title: string; slug: string; position: number; };
export type Lesson = { id: string; topic_id: string; subject_id: string; title: string; slug: string; introduction: string; objectives: string[]; content: string; summary: string; revision_notes: string[]; status: 'draft' | 'published' | 'archived'; duration_minutes: number; position: number; created_at: string; };
export type Resource = { id: string; lesson_id: string; type: 'video' | 'pdf'; title: string; url: string; position: number; };
export type Progress = { id: string; student_id: string; lesson_id: string; status: 'not_started' | 'in_progress' | 'completed'; opened_at: string | null; completed_at: string | null; updated_at: string; };
export type Quiz = { id: string; subject_id: string; topic_id: string | null; lesson_id: string | null; title: string; description: string; status: 'draft' | 'published' | 'archived'; time_limit_minutes: number | null; };
export type Question = { id: string; quiz_id: string; text: string; explanation: string; difficulty: string; topic_id: string | null; position: number; options: Option[]; };
export type Option = { id: string; question_id: string; label: string; text: string; is_correct?: boolean; position: number; };
export type Attempt = { id: string; student_id: string; quiz_id: string; subject_id: string; topic_id: string | null; total: number; correct: number; incorrect: number; percentage: number; created_at: string; };
export type LiveClass = { id: string; title: string; description: string; subject_id: string | null; starts_at: string; ends_at: string; meeting_url: string; status: 'upcoming' | 'ongoing' | 'completed' | 'cancelled'; audience: 'all' | 'selected'; created_by: string; };
export type Notification = { id: string; student_id: string; title: string; message: string; destination: string | null; read_at: string | null; created_at: string; };
