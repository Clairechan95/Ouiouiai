-- Record explicit entry into each listening-course step for process research.
-- No existing rows or table columns are changed.

alter table public.learning_events
  drop constraint if exists learning_events_event_type_check;

alter table public.learning_events
  add constraint learning_events_event_type_check check (
    event_type in (
      'session_started', 'activity_interval', 'session_ended',
      'lookup_requested', 'lookup_succeeded', 'lookup_failed',
      'word_saved', 'word_removed',
      'practice_started', 'practice_submitted', 'practice_completed',
      'lesson_started', 'step_entered', 'lesson_completed',
      'answer_submitted', 'media_replayed', 'support_opened',
      'media_error', 'request_timeout'
    )
  );
