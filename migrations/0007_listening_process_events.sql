-- Detailed listening-process events for the first lesson pilot.
-- Existing rows remain unchanged; new clients send schema_version 2.

alter table public.learning_events
  drop constraint if exists learning_events_event_type_check;

alter table public.learning_events
  add constraint learning_events_event_type_check check (
    event_type in (
      'session_started', 'activity_interval', 'session_ended',
      'lookup_requested', 'lookup_succeeded', 'lookup_failed',
      'word_saved', 'word_removed',
      'practice_started', 'practice_submitted', 'practice_completed',
      'lesson_started', 'lesson_completed',
      'answer_submitted', 'media_replayed', 'support_opened',
      'media_error', 'request_timeout'
    )
  );

create index if not exists idx_learning_events_attempt_occurred
  on public.learning_events (attempt_id, occurred_at, sequence_no)
  where attempt_id is not null;
