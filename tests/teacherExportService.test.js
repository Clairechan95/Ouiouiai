import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const loadExportService = () => {
  const module = { exports: {} };
  const source = fs.readFileSync(new URL('../services/teacherExportService.ts', import.meta.url), 'utf8');
  vm.runInNewContext(ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, { exports: module.exports, module, require: () => ({}), Intl, Date, Map, Set, JSON });
  return module.exports;
};

const fixture = () => ({
  classInfo: { id: 'class-1', name: '25级法语内招班' },
  memberships: [{
    class_id: 'class-1', user_id: 'student-1', display_name_override: '测试学生', student_number: '2025001',
    research_id: 'FLE-001', status: 'active', joined_at: '2026-12-01T00:00:00.000Z',
  }],
  profiles: [{ user_id: 'student-1', role: 'student', display_name: '学生', research_id: 'FLE-001' }],
  sessions: [{
    id: 'session-1', user_id: 'student-1', site: 'domestic', device_category: 'mobile',
    started_at: '2026-12-01T01:00:00.000Z', last_active_at: '2026-12-01T01:20:00.000Z',
    ended_at: null, active_seconds: 0, end_reason: null,
  }],
  events: [
    {
      id: 'event-1', session_id: 'session-1', user_id: 'student-1', event_type: 'lesson_started', module: 'listening',
      target_id: 'se-presenter', attempt_id: 'attempt-1', sequence_no: 1, occurred_at: '2026-12-01T01:01:00.000Z',
      properties: { course_id: 'se-presenter', course_title: 'Se présenter en France' },
    },
    {
      id: 'event-2', session_id: 'session-1', user_id: 'student-1', event_type: 'step_entered', module: 'listening',
      target_id: 'se-presenter:step:2', attempt_id: 'attempt-1', sequence_no: 2, occurred_at: '2026-12-01T01:02:00.000Z',
      properties: { course_id: 'se-presenter', step: 2, step_label: '核验' },
    },
    {
      id: 'event-3', session_id: 'session-1', user_id: 'student-1', event_type: 'answer_submitted', module: 'listening',
      target_id: 'se-presenter:gist', attempt_id: 'attempt-1', sequence_no: 3, occurred_at: '2026-12-01T01:03:00.000Z',
      properties: { course_id: 'se-presenter', activity_label: '第一次核验', question_label: '人数', response_stage: 'first', response_number: 1, selected_answer: 3, expected_answer: 3, correct: true },
    },
    {
      id: 'event-4', session_id: 'session-1', user_id: 'student-1', event_type: 'lesson_completed', module: 'listening',
      target_id: 'se-presenter', attempt_id: 'attempt-1', sequence_no: 4, occurred_at: '2026-12-01T01:20:00.000Z',
      properties: { course_id: 'se-presenter', course_title: 'Se présenter en France' },
    },
    {
      id: 'lookup-1', session_id: 'session-1', user_id: 'student-1', event_type: 'lookup_requested', module: 'search',
      target_id: 'bonjour', attempt_id: null, sequence_no: 5, occurred_at: '2026-12-01T01:21:00.000Z', properties: { request_id: 'request-1' },
    },
    {
      id: 'lookup-2', session_id: 'session-1', user_id: 'student-1', event_type: 'lookup_succeeded', module: 'search',
      target_id: 'bonjour', attempt_id: null, sequence_no: 6, occurred_at: '2026-12-01T01:21:01.000Z', properties: { request_id: 'request-1', cache_hit: true, duration_ms: 18 },
    },
  ],
  listeningRecords: [{
    user_id: 'student-1', course_id: 'se-presenter', status: 'completed', current_step: 5, max_step: 5,
    completed_at: '2026-12-01T01:20:00.000Z', updated_at: '2026-12-01T01:20:00.000Z',
    learning_archive: {
      attemptId: 'attempt-1', courseTitle: 'Se présenter en France', completedAt: '2026-12-01T01:20:00.000Z',
      scores: [], errors: [], strategies: ['抓住关键词'], personalExpression: 'Je suis étudiante.',
    },
  }],
});

test('listening research export keeps identity, step, answer and final reflection in one longitudinal file', () => {
  const service = loadExportService();
  const rows = service.buildListeningResearchExportRows(fixture(), new Set(['student-1']));
  const header = rows[0];
  const stepRow = rows.find(row => row[13] === 'step_entered');
  const answerRow = rows.find(row => row[13] === 'answer_submitted');
  const completionRow = rows.find(row => row[13] === 'lesson_completed');
  assert.equal(stepRow[3], 'FLE-001');
  assert.equal(stepRow[11], 2);
  assert.equal(answerRow[19], 3);
  assert.equal(answerRow[20], 3);
  assert.equal(answerRow[21], true);
  assert.equal(completionRow[28], '抓住关键词');
  assert.equal(completionRow[29], 'Je suis étudiante.');
  assert.ok(header.includes('技术错误或中断'));
});

test('lookup export joins request and result into one row', () => {
  const service = loadExportService();
  const rows = service.buildLookupExportRows(fixture(), new Set(['student-1']));
  assert.equal(rows.length, 2);
  assert.equal(rows[1][4], 'bonjour');
  assert.equal(rows[1][7], '成功');
  assert.equal(rows[1][9], true);
  assert.equal(rows[1][10], 18);
});
