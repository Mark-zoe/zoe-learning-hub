'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Pencil, Plus, Save, Trash2, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/browser';
import { errorMessage } from '@/lib/utils';
import type { Lesson, Quiz, SubjectRow, Topic } from '@/lib/types';
import { Alert } from './ui';

type EditorOption = { id: string; label: string; text: string; is_correct: boolean };
type EditorQuestion = { id: string; text: string; explanation: string; difficulty: string; topic_id: string | null; options: EditorOption[] };
type DetailsValues = { title: string; description: string; status: string; time_limit: string; subject_id: string; topic_id: string; lesson_id: string };

function parseTimeLimit(raw: FormDataEntryValue | string | null): number | null {
  const value = String(raw ?? '').trim();
  if (!value) return null;
  const minutes = Number.parseInt(value, 10);
  if (!Number.isInteger(minutes) || minutes < 1) throw new Error('Time limit must be a whole number of minutes (1 or more).');
  return minutes;
}

function QuizDetailsForm({ quiz, subjects, topics, lessons, busy, onSave }: { quiz: Quiz; subjects: SubjectRow[]; topics: Topic[]; lessons: Lesson[]; busy: boolean; onSave: (values: DetailsValues) => Promise<void> }) {
  const [subjectId, setSubjectId] = useState(quiz.subject_id);
  const [topicId, setTopicId] = useState(quiz.topic_id || '');
  const [lessonId, setLessonId] = useState(quiz.lesson_id || '');
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void onSave({
      title: String(form.get('title')),
      description: String(form.get('description')),
      status: String(form.get('status')),
      time_limit: String(form.get('time_limit') ?? ''),
      subject_id: subjectId,
      topic_id: topicId,
      lesson_id: lessonId,
    });
  }
  return (
    <form className="form-card" style={{ marginTop: 20 }} onSubmit={submit}>
      <h2>Edit quiz details</h2>
      <div className="field"><label>Title</label><input name="title" required defaultValue={quiz.title} /></div>
      <div className="field"><label>Description</label><textarea name="description" defaultValue={quiz.description} /></div>
      <div className="field-row">
        <div className="field"><label>Subject</label>
          <select value={subjectId} onChange={(e) => { setSubjectId(e.target.value); setTopicId(''); setLessonId(''); }}>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div className="field"><label>Topic (optional)</label>
          <select value={topicId} onChange={(e) => setTopicId(e.target.value)}>
            <option value="">None</option>
            {topics.filter((t) => t.subject_id === subjectId).map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
          </select>
        </div>
      </div>
      <div className="field-row">
        <div className="field"><label>Lesson (optional)</label>
          <select value={lessonId} onChange={(e) => setLessonId(e.target.value)}>
            <option value="">None</option>
            {lessons.filter((l) => l.subject_id === subjectId).map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
          </select>
        </div>
        <div className="field"><label>Status</label><select name="status" defaultValue={quiz.status}><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select></div>
      </div>
      <div className="field"><label>Time limit in minutes (optional)</label><input name="time_limit" type="number" min={1} step={1} placeholder="No limit" defaultValue={quiz.time_limit_minutes ?? ''} /></div>
      <button className="button primary" disabled={busy}><Save size={15}/> Save quiz details</button>
    </form>
  );
}

export function QuizManager({ subjects, topics, lessons, quizzes }: { subjects: SubjectRow[]; topics: Topic[]; lessons: Lesson[]; quizzes: Quiz[] }) {
  const router = useRouter();
  const [subject, setSubject] = useState(subjects[0]?.id || '');
  const [quizId, setQuizId] = useState(quizzes[0]?.id || '');
  const [questions, setQuestions] = useState<EditorQuestion[]>([]);
  const [loadedQuizId, setLoadedQuizId] = useState<string | null>(null);
  const [editing, setEditing] = useState<EditorQuestion | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const active = quizzes.find((q) => q.id === quizId) || null;
  const ready = !quizId || loadedQuizId === quizId;

  function normalizeQuestions(data: unknown): EditorQuestion[] {
    return ((data as EditorQuestion[]) || []).map((q) => ({ ...q, options: q.options || [] }));
  }

  async function loadQuestions(id: string) {
    if (!id) return;
    const { data, error } = await createClient().rpc('zoe_content_questions', { p_quiz: id });
    if (error) { setError(error.message); setLoadedQuizId(id); return; }
    setQuestions(normalizeQuestions(data));
    setLoadedQuizId(id);
  }

  useEffect(() => {
    if (!quizId) return;
    let active = true;
    createClient().rpc('zoe_content_questions', { p_quiz: quizId }).then(({ data, error }) => {
      if (!active) return;
      if (error) { setError(error.message); setLoadedQuizId(quizId); return; }
      setQuestions(normalizeQuestions(data));
      setLoadedQuizId(quizId);
    });
    return () => { active = false; };
  }, [quizId]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true); setError(''); setMessage('');
    try {
      const timeLimit = parseTimeLimit(form.get('time_limit'));
      const { data, error } = await createClient().from('zoe_quizzes').insert({
        subject_id: String(form.get('subject')),
        topic_id: String(form.get('topic')) || null,
        lesson_id: String(form.get('lesson')) || null,
        title: String(form.get('title')),
        description: String(form.get('description')),
        status: String(form.get('status')),
        time_limit_minutes: timeLimit,
      }).select('id').single();
      if (error) throw error;
      setQuizId(data.id);
      setEditing(null);
      setMessage('Quiz created — add your first question below.');
      router.refresh();
    } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  }

  async function saveDetails(values: DetailsValues) {
    if (!active) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const timeLimit = parseTimeLimit(values.time_limit);
      const { error } = await createClient().from('zoe_quizzes').update({
        title: values.title,
        description: values.description,
        subject_id: values.subject_id,
        topic_id: values.topic_id || null,
        lesson_id: values.lesson_id || null,
        status: values.status,
        time_limit_minutes: timeLimit,
      }).eq('id', active.id);
      if (error) throw error;
      setMessage('Quiz details saved.');
      router.refresh();
    } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  }

  async function saveQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    const form = new FormData(element);
    const wasEditing = Boolean(editing);
    setBusy(true); setError(''); setMessage('');
    try {
      const options = ['A', 'B', 'C', 'D'].map((label) => ({ label, text: String(form.get(`option_${label}`)) }));
      const { error } = await createClient().rpc('zoe_save_question', {
        p_quiz: quizId,
        p_question: editing?.id ?? null,
        p_text: String(form.get('text')),
        p_explanation: String(form.get('explanation')),
        p_difficulty: String(form.get('difficulty')),
        p_options: options,
        p_correct: String(form.get('correct')),
      });
      if (error) throw error;
      setMessage(wasEditing ? 'Question updated.' : 'Question added — add another one below.');
      setEditing(null);
      if (!wasEditing) element.reset();
      await loadQuestions(quizId);
    } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  }

  async function removeQuestion(q: EditorQuestion) {
    if (!window.confirm('Delete this question? This cannot be undone.')) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const { error } = await createClient().rpc('zoe_delete_question', { p_question: q.id });
      if (error) throw error;
      setMessage('Question deleted.');
      if (editing?.id === q.id) setEditing(null);
      await loadQuestions(quizId);
    } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  }

  async function status(id: string, value: string) {
    const { error } = await createClient().from('zoe_quizzes').update({ status: value }).eq('id', id);
    if (error) setError(error.message);
    else { setMessage('Quiz status updated.'); router.refresh(); }
  }

  function beginEdit(q: EditorQuestion) {
    setEditing(q);
    window.requestAnimationFrame(() => document.getElementById('question-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  }

  return (
    <>
      {error && <Alert kind="error">{error}</Alert>}
      {message && <Alert kind="success">{message}</Alert>}

      <form className="form-card" onSubmit={create}>
        <h2>Create a quiz</h2>
        <div className="field"><label>Title</label><input name="title" required /></div>
        <div className="field"><label>Description</label><textarea name="description" /></div>
        <div className="field-row">
          <div className="field"><label>Subject</label><select name="subject" value={subject} onChange={(e) => setSubject(e.target.value)}>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
          <div className="field"><label>Topic (optional)</label><select name="topic"><option value="">None</option>{topics.filter((t) => t.subject_id === subject).map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}</select></div>
        </div>
        <div className="field-row">
          <div className="field"><label>Lesson (optional)</label><select name="lesson"><option value="">None</option>{lessons.filter((l) => l.subject_id === subject).map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}</select></div>
          <div className="field"><label>Status</label><select name="status" defaultValue="draft"><option value="draft">Draft</option><option value="published">Published</option></select></div>
        </div>
        <div className="field"><label>Time limit in minutes (optional)</label><input name="time_limit" type="number" min={1} step={1} placeholder="No limit" /></div>
        <button className="button primary" disabled={busy}><Plus size={15}/> Create quiz</button>
      </form>

      <div className="section-heading" style={{ marginTop: 25 }}>
        <h2>Manage quizzes</h2>
        <span className="pill neutral">{quizzes.length} total</span>
      </div>
      <div className="lesson-list">
        {quizzes.map((q) => (
          <div className="lesson-row" key={q.id}>
            <div>
              <h3>{q.title}</h3>
              <p>{q.status}{q.time_limit_minutes ? ` · ${q.time_limit_minutes} min timer` : ' · no time limit'}</p>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <button className="button secondary" onClick={() => { setQuizId(q.id); setEditing(null); }} aria-pressed={q.id === quizId}>{q.id === quizId ? 'Editing' : 'Open'}</button>
              <select style={{ maxWidth: 140 }} value={q.status} onChange={(e) => status(q.id, e.target.value)} aria-label={`Status for ${q.title}`}>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>
        ))}
        {!quizzes.length && <p className="muted">No quizzes yet — create one above.</p>}
      </div>

      {active && (
        <>
          <QuizDetailsForm key={active.id} quiz={active} subjects={subjects} topics={topics} lessons={lessons} busy={busy} onSave={saveDetails} />

          <div className="section-heading" style={{ marginTop: 25 }}>
            <h2>Questions</h2>
            <span className="pill neutral">{ready ? `${questions.length} question${questions.length === 1 ? '' : 's'}` : 'Loading…'}</span>
          </div>
          {!ready ? (
            <p className="muted">Loading questions…</p>
          ) : !questions.length ? (
            <p className="muted">No questions yet — add the first one below.</p>
          ) : questions.map((q, i) => (
            <div className="question-card" key={q.id}>
              <div className="question-card-head">
                <span className="lesson-number">{i + 1}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ fontWeight: 600 }}>{q.text}</p>
                  <p className="muted" style={{ fontSize: 12, marginTop: 3 }}>{q.difficulty}</p>
                </div>
                <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                  <button className="button secondary" onClick={() => beginEdit(q)}><Pencil size={14}/> Edit</button>
                  <button className="button secondary" onClick={() => removeQuestion(q)}><Trash2 size={14}/> Delete</button>
                </div>
              </div>
              {q.options.map((o) => (
                <div className="question-option" key={o.id}>
                  <span>{o.label}.</span>
                  <span style={{ flex: 1 }}>{o.text}</span>
                  {o.is_correct && <span className="correct-mark"><Check size={12}/> Correct</span>}
                </div>
              ))}
              {q.explanation && <p className="muted" style={{ fontSize: 13, marginTop: 7 }}>Explanation: {q.explanation}</p>}
            </div>
          ))}

          <form id="question-form" key={editing ? `edit-${editing.id}` : 'new'} className="form-card" style={{ marginTop: 20 }} onSubmit={saveQuestion}>
            <h2>{editing ? 'Edit question' : 'Add a question'}</h2>
            {editing && <p className="muted" style={{ margin: '4px 0 10px', fontSize: 13 }}>Editing question {questions.findIndex((q) => q.id === editing.id) + 1} of {questions.length}. Save your changes or cancel below.</p>}
            <div className="field"><label>Question text</label><textarea name="text" required defaultValue={editing?.text} /></div>
            {['A', 'B', 'C', 'D'].map((label) => (
              <div className="field" key={label}><label>Option {label}</label><input name={`option_${label}`} required defaultValue={editing?.options.find((o) => o.label === label)?.text} /></div>
            ))}
            <div className="field-row">
              <div className="field"><label>Correct answer</label>
                <select name="correct" defaultValue={editing ? editing.options.find((o) => o.is_correct)?.label || 'A' : 'A'}>
                  {['A', 'B', 'C', 'D'].map((l) => <option key={l}>{l}</option>)}
                </select>
              </div>
              <div className="field"><label>Difficulty</label>
                <select name="difficulty" defaultValue={editing?.difficulty || 'standard'}>
                  <option value="easy">Easy</option>
                  <option value="standard">Standard</option>
                  <option value="challenging">Challenging</option>
                </select>
              </div>
            </div>
            <div className="field"><label>Explanation</label><textarea name="explanation" required defaultValue={editing?.explanation} /></div>
            <div className="form-actions">
              <button className="button primary" disabled={busy}>{editing ? <Save size={15}/> : <Plus size={15}/>} {editing ? 'Save changes' : 'Save question'}</button>
              {editing && <button type="button" className="button secondary" onClick={() => setEditing(null)}><X size={15}/> Cancel edit</button>}
            </div>
          </form>
        </>
      )}
      {!active && <p className="muted" style={{ marginTop: 18 }}>Select a quiz above to view its questions and edit them.</p>}
    </>
  );
}
