import { notFound, redirect } from 'next/navigation';
import { Shell } from '@/components/shell';
import { PageHeading } from '@/components/ui';
import { AccountActions } from '@/components/account-actions';
import { getProfile } from '@/lib/data';
import { createClient } from '@/lib/supabase/server';
import { formatDate, formatDateTime } from '@/lib/utils';

export const dynamic = 'force-dynamic';

function signalOf(avg: number | null) {
  if (avg === null) return { label: 'No quiz data', className: 'neutral' };
  if (avg >= 75) return { label: 'Strong', className: 'success' };
  if (avg >= 50) return { label: 'Developing', className: '' };
  return { label: 'Needs focus', className: 'danger' };
}

export default async function StudentProfile({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const viewer = await getProfile();
  if (!viewer || !['admin', 'super_admin'].includes(viewer.role)) redirect('/admin');
  const db = await createClient();
  if (!db) notFound();

  const [{ data: student }, { data: attempts }, { data: progress }, { data: selections }, { data: subjects }, { data: lessons }, { data: topics }, { data: quizzes }] = await Promise.all([
    db.from('zoe_profiles').select('*').eq('id', id).maybeSingle(),
    db.from('zoe_attempts').select('*').eq('student_id', id).order('created_at', { ascending: false }),
    db.from('zoe_lesson_progress').select('*').eq('student_id', id),
    db.from('zoe_student_subjects').select('subject_id').eq('student_id', id),
    db.from('zoe_subjects').select('*'),
    db.from('zoe_lessons').select('id,title,subject_id,topic_id,status'),
    db.from('zoe_topics').select('id,title,subject_id,archived'),
    db.from('zoe_quizzes').select('id,title,topic_id,subject_id'),
  ]);
  if (!student) notFound();

  const subjectName = (subjectId: string | null | undefined) => (subjectId && subjects?.find((s) => s.id === subjectId)?.name) || 'Subject';
  const topicById = new Map((topics || []).map((t) => [t.id, t]));
  const lessonById = new Map((lessons || []).map((l) => [l.id, l]));
  const quizById = new Map((quizzes || []).map((q) => [q.id, q]));

  const completed = (progress || [])
    .filter((p) => p.status === 'completed')
    .sort((a, b) => String(b.completed_at || '').localeCompare(String(a.completed_at || '')));
  const started = (progress || []).filter((p) => p.status !== 'completed');
  const completedIds = new Set(completed.map((p) => p.lesson_id));

  const attemptRows = (attempts || []).map((a) => {
    const quiz = quizById.get(a.quiz_id);
    const topicId = a.topic_id || quiz?.topic_id || null;
    const topic = topicId ? topicById.get(topicId) : undefined;
    return { attempt: a, quizTitle: quiz?.title || 'Archived quiz', topicId, topicTitle: topic?.title || 'General' };
  });

  const selectedIds = new Set((selections || []).map((s) => s.subject_id));
  const activityTopicIds = new Set<string>();
  for (const p of progress || []) {
    const lesson = lessonById.get(p.lesson_id);
    if (lesson?.topic_id) activityTopicIds.add(lesson.topic_id);
  }
  for (const row of attemptRows) if (row.topicId) activityTopicIds.add(row.topicId);

  const topicRows = (topics || [])
    .filter((t) => !t.archived && (selectedIds.has(t.subject_id) || activityTopicIds.has(t.id)))
    .map((t) => {
      const topicLessons = (lessons || []).filter((l) => l.topic_id === t.id && l.status === 'published');
      const lessonsDone = topicLessons.filter((l) => completedIds.has(l.id)).length;
      const topicAttempts = attemptRows.filter((r) => r.topicId === t.id);
      const count = topicAttempts.length;
      const best = count ? Math.max(...topicAttempts.map((r) => r.attempt.percentage)) : null;
      const avg = count ? Math.round(topicAttempts.reduce((sum, r) => sum + r.attempt.percentage, 0) / count) : null;
      return { topic: t, lessonsDone, lessonsTotal: topicLessons.length, attempts: count, best, avg };
    })
    .filter((r) => r.lessonsTotal > 0 || r.lessonsDone > 0 || r.attempts > 0);

  const strengths = topicRows.filter((r) => r.avg !== null && r.avg >= 75).sort((a, b) => (b.avg || 0) - (a.avg || 0));
  const weaknesses = topicRows.filter((r) => r.avg !== null && r.avg < 50).sort((a, b) => (a.avg || 0) - (b.avg || 0));

  return (
    <Shell profile={viewer} admin>
      <PageHeading eyebrow="STUDENT PROFILE" title={student.full_name || 'Unnamed student'} description={`${student.email} · ${student.student_id}`} />

      <div className="detail-grid">
        <section className="panel">
          <h3>Personal information</h3>
          <p>Registered: {formatDate(student.created_at)}</p>
          <p>Status: {student.status}</p>
          <p>Target: {student.target_score || 'Not set'}</p>
          <p>Course: {student.intended_course || 'Not set'}</p>
          <p>Institution: {student.intended_institution || 'Not set'}</p>
        </section>
        <section className="panel">
          <h3>Academic and engagement</h3>
          <p>Selected subjects: {(subjects || []).filter((s) => selectedIds.has(s.id)).map((s) => s.name).join(', ') || 'Not selected'}</p>
          <p>Lessons completed: {completed.length} of {completed.length + started.length} opened</p>
          <p>Quiz attempts: {attemptRows.length}</p>
          <p>Last login: {formatDateTime(student.last_login_at)}</p>
          <p>Last activity: {formatDateTime(student.last_activity_at)}</p>
        </section>
      </div>

      <div className="section-heading" style={{ marginTop: 24 }}>
        <h2>Lesson progress</h2>
        <span className="pill neutral">{completed.length} completed · {started.length} in progress</span>
      </div>
      {completed.length || started.length ? (
        <>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Lesson</th><th>Subject</th><th>Topic</th><th>Status</th><th>Completed</th></tr></thead>
              <tbody>
                {completed.map((p) => {
                  const lesson = lessonById.get(p.lesson_id);
                  return (
                    <tr key={p.id}>
                      <td>{lesson?.title || 'Removed lesson'}</td>
                      <td>{lesson ? subjectName(lesson.subject_id) : '—'}</td>
                      <td>{lesson ? topicById.get(lesson.topic_id)?.title || '—' : '—'}</td>
                      <td><span className="pill success">Completed</span></td>
                      <td>{formatDate(p.completed_at)}</td>
                    </tr>
                  );
                })}
                {started.map((p) => {
                  const lesson = lessonById.get(p.lesson_id);
                  return (
                    <tr key={p.id}>
                      <td>{lesson?.title || 'Removed lesson'}</td>
                      <td>{lesson ? subjectName(lesson.subject_id) : '—'}</td>
                      <td>{lesson ? topicById.get(lesson.topic_id)?.title || '—' : '—'}</td>
                      <td><span className="pill">{String(p.status).replace('_', ' ')}</span></td>
                      <td>—</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <div className="panel"><p className="muted">No lessons opened yet. Completed and in-progress lessons appear here with their subject and topic.</p></div>
      )}

      <div className="section-heading" style={{ marginTop: 24 }}>
        <h2>Strengths and weaknesses</h2>
      </div>
      <p className="muted" style={{ fontSize: 12, marginTop: -6, marginBottom: 12 }}>
        Based on this student&apos;s submitted quiz attempts and completed lessons. These are practice scores, not predicted JAMB scores.
      </p>
      <div className="detail-grid" style={{ marginBottom: 15 }}>
        <section className="panel">
          <h3>Strengths</h3>
          {strengths.length ? (
            <div className="badge-list">{strengths.map((r) => <span key={r.topic.id} className="pill success">{r.topic.title} · {r.avg}%</span>)}</div>
          ) : (
            <p className="muted" style={{ marginTop: 8 }}>Not enough quiz data yet to name strengths.</p>
          )}
        </section>
        <section className="panel">
          <h3>Weaknesses</h3>
          {weaknesses.length ? (
            <div className="badge-list">{weaknesses.map((r) => <span key={r.topic.id} className="pill danger">{r.topic.title} · {r.avg}%</span>)}</div>
          ) : (
            <p className="muted" style={{ marginTop: 8 }}>No topics below 50% average yet.</p>
          )}
        </section>
      </div>

      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Subject</th><th>Topic</th><th>Lessons done</th><th>Attempts</th><th>Best</th><th>Average</th><th>Signal</th></tr></thead>
          <tbody>
            {topicRows.map((r) => {
              const signal = signalOf(r.avg);
              return (
                <tr key={r.topic.id}>
                  <td>{subjectName(r.topic.subject_id)}</td>
                  <td>{r.topic.title}</td>
                  <td>{r.lessonsDone}/{r.lessonsTotal}</td>
                  <td>{r.attempts}</td>
                  <td>{r.best === null ? '—' : `${r.best}%`}</td>
                  <td>{r.avg === null ? '—' : `${r.avg}%`}</td>
                  <td><span className={`pill ${signal.className}`}>{signal.label}</span></td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!topicRows.length && <p className="muted" style={{ padding: 20 }}>No topic activity yet. Rows appear once the student opens lessons or submits quizzes.</p>}
      </div>

      <div className="section-heading" style={{ marginTop: 24 }}>
        <h2>Assessment history</h2>
        <span className="pill neutral">{attemptRows.length} attempt{attemptRows.length === 1 ? '' : 's'}</span>
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Date</th><th>Quiz</th><th>Topic</th><th>Score</th></tr></thead>
          <tbody>
            {attemptRows.map(({ attempt: a, quizTitle, topicTitle }) => (
              <tr key={a.id}>
                <td>{formatDate(a.created_at)}</td>
                <td>{quizTitle}</td>
                <td>{topicTitle}</td>
                <td>{a.percentage}% <span className="muted">({a.correct}/{a.total})</span></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!attemptRows.length && <p className="muted" style={{ padding: 20 }}>No assessment records yet.</p>}
      </div>

      {viewer.role === 'super_admin' && (
        <section className="panel" style={{ marginTop: 18 }}>
          <h3>Account management</h3>
          <p className="muted" style={{ margin: '8px 0 12px' }}>Deactivation preserves history. Permanent deletion is irreversible.</p>
          <AccountActions id={student.id} status={student.status} role={student.role} canDelete />
        </section>
      )}
    </Shell>
  );
}
