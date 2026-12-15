'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, RotateCcw } from 'lucide-react';
import { createClient } from '@/lib/supabase/browser';
import { errorMessage, formatClock } from '@/lib/utils';
import type { Question, Quiz } from '@/lib/types';
import { Alert } from './ui';

type Result = { attempt_id: string; total: number; correct: number; incorrect: number; percentage: number };
type StartInfo = { client_attempt_id: string; started_at: string; server_now: string; time_limit_minutes: number | null };

export function QuizRunner({ quiz, questions }: { quiz: Quiz; questions: Question[] }) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [clock, setClock] = useState<{ endsAt: number; offset: number } | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [review, setReview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [expired, setExpired] = useState(false);
  const [error, setError] = useState('');
  const startRef = useRef<Promise<string> | null>(null);
  const liveRef = useRef<{ submit: (forced?: boolean) => Promise<void>; busy: boolean; result: Result | null; expired: boolean }>({ submit: async () => {}, busy: false, result: null, expired: false });
  const timeLimit = quiz.time_limit_minutes ?? null;
  const question = questions[index];

  function start(): Promise<string> {
    if (!startRef.current) {
      startRef.current = (async () => {
        const { data, error } = await createClient().rpc('zoe_start_attempt', { p_quiz: quiz.id });
        if (error) throw error;
        const info = data as StartInfo;
        if (info.time_limit_minutes && info.started_at) {
          const endsAt = Date.parse(info.started_at) + info.time_limit_minutes * 60000;
          const offset = Date.parse(info.server_now) - Date.now();
          setClock({ endsAt, offset });
          setRemaining(Math.max(0, endsAt - (Date.now() + offset)));
        }
        return info.client_attempt_id;
      })();
      startRef.current.catch(() => { startRef.current = null; });
    }
    return startRef.current;
  }

  async function submit(forced = false) {
    if (busy || result) return;
    if (!forced && Object.keys(answers).length < questions.length && !window.confirm(`${questions.length - Object.keys(answers).length} question(s) unanswered. Unanswered questions count as incorrect. Submit anyway?`)) return;
    setBusy(true);
    setError('');
    try {
      const id = await start();
      const { data, error } = await createClient().rpc('zoe_submit_quiz', { p_quiz: quiz.id, p_answers: answers, p_client_attempt: id });
      if (error) throw error;
      setResult(data as Result);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => { liveRef.current = { submit, busy, result, expired }; });

  useEffect(() => {
    if (!questions.length) return;
    start().catch((e) => setError(errorMessage(e)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!clock || result) return;
    const tick = () => {
      const ms = Math.max(0, clock.endsAt - (Date.now() + clock.offset));
      setRemaining(ms);
      const live = liveRef.current;
      if (ms === 0 && !live.expired && !live.busy && !live.result) {
        live.expired = true;
        setExpired(true);
        void live.submit(true);
      }
    };
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [clock, result]);

  function retry() {
    startRef.current = null;
    setClock(null);
    setRemaining(null);
    setExpired(false);
    setAnswers({});
    setIndex(0);
    setResult(null);
    setReview(false);
    setError('');
    start().catch((e) => setError(errorMessage(e)));
  }

  if (!questions.length) return <Alert>This quiz has no published questions yet.</Alert>;

  if (result) return (
    <section className="quiz-card">
      <span className="pill success"><CheckCircle2 size={14}/> ATTEMPT SAVED</span>
      <h2 style={{ marginTop: 12 }}>You scored {result.percentage}%</h2>
      <p className="muted" style={{ margin: '8px 0 18px' }}>{result.correct} correct · {result.incorrect} incorrect · {result.total} questions. This is a quiz score, not a predicted JAMB score.</p>
      <div className="form-actions" style={{ justifyContent: 'flex-start' }}>
        <Link className="button primary" href={`/quizzes/${quiz.id}/results/${result.attempt_id}`}>View explanations <ArrowRight size={16}/></Link>
        <button className="button secondary" onClick={retry}><RotateCcw size={16}/> Try again</button>
      </div>
    </section>
  );

  const timerLabel = remaining === null ? (timeLimit !== null ? `${timeLimit} min` : null) : formatClock(remaining);
  const timerClass = remaining === null ? 'neutral' : remaining <= 60000 ? 'timer urgent' : 'timer';

  return (
    <section className="quiz-card">
      <div className="section-heading">
        <h2>{quiz.title}</h2>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          {timeLimit !== null && timerLabel && (
            <span className={`pill ${timerClass}`} data-testid="quiz-timer"><Clock size={13}/> {timerLabel}</span>
          )}
          <span className="pill neutral">{Object.keys(answers).length}/{questions.length} answered</span>
        </div>
      </div>
      <p className="muted" style={{ fontSize: 12 }}>{quiz.description}</p>
      <div className="question-dots">{questions.map((q, i) => <button key={q.id} className={`${answers[q.id] ? 'answered' : ''} ${i === index && !review ? 'current' : ''}`} onClick={() => { setIndex(i); setReview(false); }} aria-label={`Question ${i + 1}`}>{i + 1}</button>)}</div>
      {error && <Alert kind="error">{error}</Alert>}
      {error && expired && (
        <div style={{ margin: '10px 0' }}>
          <button className="button secondary" onClick={retry}><RotateCcw size={16}/> Restart quiz</button>
        </div>
      )}
      {review ? (
        <>
          <h3>Review your answers</h3>
          {questions.map((q, i) => (
            <div key={q.id} className="lesson-row" style={{ marginTop: 8 }}>
              <span className="lesson-number">{i + 1}</span>
              <div><strong>{q.text}</strong><p>{q.options.find((o) => o.id === answers[q.id])?.text || 'Not answered'}</p></div>
              <button className="text-link" onClick={() => { setIndex(i); setReview(false); }}>Change</button>
            </div>
          ))}
          <div className="quiz-nav">
            <button className="button secondary" onClick={() => setReview(false)}><ArrowLeft size={16}/> Back</button>
            <button className="button primary" onClick={() => submit(expired)} disabled={busy}>{busy ? (expired ? "Time's up — submitting…" : 'Submitting…') : expired && error ? 'Submit again' : 'Submit quiz'}<ArrowRight size={16}/></button>
          </div>
        </>
      ) : (
        <>
          <h3 style={{ margin: '17px 0 12px' }}>Question {index + 1} of {questions.length}</h3>
          <p style={{ fontSize: 16, fontWeight: 600 }}>{question.text}</p>
          {question.options.map((option) => (
            <button key={option.id} className={`quiz-option ${answers[question.id] === option.id ? 'selected' : ''}`} onClick={() => setAnswers({ ...answers, [question.id]: option.id })}>
              <span>{option.label}</span><span>{option.text}</span>
            </button>
          ))}
          <div className="quiz-nav">
            <button className="button secondary" disabled={index === 0} onClick={() => setIndex((i) => i - 1)}><ArrowLeft size={16}/> Previous</button>
            {index < questions.length - 1 ? (
              <button className="button primary" onClick={() => setIndex((i) => i + 1)}>Next <ArrowRight size={16}/></button>
            ) : (
              <button className="button primary" onClick={() => setReview(true)}>Review answers <ArrowRight size={16}/></button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
