import type { LearnerProfile } from './classService';
import type {
  TeacherClassData,
  TeacherEvent,
  TeacherMembership,
  TeacherSession,
} from './teacherAnalyticsService';
import type { ListeningLearningAttempt } from './listeningProgressService';

const COURSE_TITLES: Record<string, string> = {
  'se-presenter': 'Se présenter en France',
  'pourquoi-francais': 'Pourquoi choisir le français ?',
  'demander-son-chemin': 'Demander son chemin',
  'faire-les-courses': 'Faire les courses au supermarché',
  'reserver-une-table': 'Réserver une table au restaurant',
};

const PRACTICE_MODULES: Record<string, string> = {
  review: '生词与填词复习',
  conjugation: '动词变位',
  dictation: '创意听写',
};

const EVENT_LABELS: Record<string, string> = {
  lesson_started: '开始课程',
  step_entered: '进入步骤',
  answer_submitted: '提交答案',
  media_replayed: '主动重听',
  support_opened: '打开学习帮助',
  lesson_completed: '完成课程',
  media_error: '媒体错误',
  request_timeout: '请求超时',
  practice_started: '开始练习',
  practice_submitted: '提交练习',
  practice_completed: '完成练习',
};

const STEP_NUMBERS: Record<string, number> = {
  预测: 0,
  初听: 1,
  整体初听: 1,
  初听理解: 1,
  核验: 2,
  第一次核验: 2,
  定向再听: 3,
  关键词听写: 4,
  反思: 5,
  学习反思: 5,
};

const beijingDateTime = (iso?: string | null) => iso ? new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
}).format(new Date(iso)) : '';

const property = (event: TeacherEvent, key: string) => event.properties?.[key];

const exportValue = (value: unknown): string | number | boolean => {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) return value.map((item) => exportValue(item)).join('；');
  if (typeof value === 'object') return JSON.stringify(value);
  return value as string | number | boolean;
};

const courseIdFor = (event: TeacherEvent) => {
  const explicit = property(event, 'course_id');
  if (typeof explicit === 'string') return explicit;
  if ((event.event_type === 'lesson_started' || event.event_type === 'lesson_completed') && event.target_id) return event.target_id;
  return Object.keys(COURSE_TITLES).find((courseId) => event.target_id?.startsWith(courseId)) ?? '';
};

const stepFor = (event: TeacherEvent) => {
  const explicit = property(event, 'step');
  if (typeof explicit === 'number') return explicit;
  const label = String(property(event, 'step_label') || property(event, 'activity_label') || '');
  return STEP_NUMBERS[label] ?? '';
};

const stepLabelFor = (event: TeacherEvent) => String(
  property(event, 'step_label') || property(event, 'activity_label') || '',
);

interface IdentityMaps {
  memberships: Map<string, TeacherMembership>;
  profiles: Map<string, LearnerProfile>;
}

const identityMaps = (data: TeacherClassData): IdentityMaps => ({
  memberships: new Map(data.memberships.map((item) => [item.user_id, item])),
  profiles: new Map(data.profiles.map((item) => [item.user_id, item])),
});

const identityCells = (data: TeacherClassData, maps: IdentityMaps, userId: string) => {
  const membership = maps.memberships.get(userId);
  const profile = maps.profiles.get(userId);
  return [
    data.classInfo.name,
    membership?.display_name_override || profile?.display_name || '',
    membership?.student_number || '',
    membership?.research_id || profile?.research_id || '',
  ];
};

export const buildSessionExportRows = (data: TeacherClassData, includedUsers: Set<string>): unknown[][] => {
  const maps = identityMaps(data);
  const rows: unknown[][] = [[
    '班级', '姓名', '学号', '匿名编号', '会话ID', '开始时间（北京时间）', '最后活动时间（北京时间）',
    '结束时间（北京时间）', '已知活跃秒数', '结束原因', '站点', '设备', '开始时间（UTC）',
  ]];
  data.sessions.filter((session) => includedUsers.has(session.user_id)).forEach((session) => rows.push([
    ...identityCells(data, maps, session.user_id),
    session.id,
    beijingDateTime(session.started_at),
    beijingDateTime(session.last_active_at),
    beijingDateTime(session.ended_at),
    session.active_seconds,
    session.end_reason,
    session.site,
    session.device_category,
    session.started_at,
  ]));
  return rows;
};

export const buildLookupExportRows = (data: TeacherClassData, includedUsers: Set<string>): unknown[][] => {
  const maps = identityMaps(data);
  const lookupEvents = data.events
    .filter((event) => includedUsers.has(event.user_id) && event.module === 'search')
    .sort((a, b) => a.occurred_at.localeCompare(b.occurred_at) || a.sequence_no - b.sequence_no);
  const completions = new Map<string, TeacherEvent>();
  lookupEvents.filter((event) => event.event_type !== 'lookup_requested').forEach((event) => {
    const requestId = String(property(event, 'request_id') || event.id);
    completions.set(`${event.user_id}:${requestId}`, event);
  });
  const rows: unknown[][] = [[
    '班级', '姓名', '学号', '匿名编号', '查询词', '发起时间（北京时间）', '完成时间（北京时间）',
    '结果', '是否重试', '是否命中缓存', '耗时毫秒', '错误类别', '请求ID', '会话ID', '发起时间（UTC）',
  ]];
  lookupEvents.filter((event) => event.event_type === 'lookup_requested').forEach((event) => {
    const requestId = String(property(event, 'request_id') || event.id);
    const result = completions.get(`${event.user_id}:${requestId}`);
    rows.push([
      ...identityCells(data, maps, event.user_id),
      event.target_id,
      beijingDateTime(event.occurred_at),
      beijingDateTime(result?.occurred_at),
      result?.event_type === 'lookup_succeeded' ? '成功' : result?.event_type === 'lookup_failed' ? '失败' : '未取得结果',
      exportValue(property(event, 'retry')),
      result ? exportValue(property(result, 'cache_hit')) : '',
      result ? exportValue(property(result, 'duration_ms')) : '',
      result ? exportValue(property(result, 'error_category')) : '',
      requestId,
      event.session_id,
      event.occurred_at,
    ]);
  });
  return rows;
};

export const buildPracticeExportRows = (data: TeacherClassData, includedUsers: Set<string>): unknown[][] => {
  const maps = identityMaps(data);
  const rows: unknown[][] = [[
    '班级', '姓名', '学号', '匿名编号', '时间（北京时间）', '模块', '事件', '学习轮次ID', '会话ID',
    '任务', '练习模式', '阶段', '方向', '题号', '学生答案', '标准答案', '是否正确', '总题数',
    '正确数', '错误数', '首次正确数', '回炉正确数', '未掌握数', '学习级别', '动词', '时态',
    '词汇数量', '错答详情JSON', '事件ID', 'UTC时间', '原始属性JSON',
  ]];
  data.events
    .filter((event) => includedUsers.has(event.user_id) && Boolean(PRACTICE_MODULES[event.module]))
    .sort((a, b) => a.occurred_at.localeCompare(b.occurred_at) || a.sequence_no - b.sequence_no)
    .forEach((event) => {
      const correct = property(event, 'correct');
      rows.push([
        ...identityCells(data, maps, event.user_id),
        beijingDateTime(event.occurred_at),
        PRACTICE_MODULES[event.module],
        EVENT_LABELS[event.event_type] || event.event_type,
        event.attempt_id,
        event.session_id,
        event.target_id,
        exportValue(property(event, 'mode')),
        exportValue(property(event, 'phase')),
        exportValue(property(event, 'direction')),
        exportValue(property(event, 'question_index')),
        exportValue(property(event, 'selected_answer')),
        exportValue(property(event, 'expected_answer')),
        typeof correct === 'boolean' ? correct : '',
        exportValue(property(event, 'total') ?? property(event, 'question_count')),
        typeof correct === 'number' ? correct : '',
        exportValue(property(event, 'incorrect')),
        exportValue(property(event, 'first_pass_correct')),
        exportValue(property(event, 'retry_correct')),
        exportValue(property(event, 'unresolved_count')),
        exportValue(property(event, 'level')),
        exportValue(property(event, 'verbs')),
        exportValue(property(event, 'tenses')),
        exportValue(property(event, 'vocabulary_count')),
        exportValue(property(event, 'wrong_answers')),
        event.id,
        event.occurred_at,
        JSON.stringify(event.properties ?? {}),
      ]);
    });
  return rows;
};

interface ArchiveAttempt {
  userId: string;
  courseId: string;
  attemptNumber: number;
  attempt: ListeningLearningAttempt;
}

const archiveAttempts = (data: TeacherClassData): ArchiveAttempt[] => data.listeningRecords.flatMap((record) => {
  if (!record.learning_archive) return [];
  const attempts = [...(record.learning_archive.previousAttempts ?? []), record.learning_archive];
  return attempts.map((attempt, index) => ({
    userId: record.user_id,
    courseId: record.course_id,
    attemptNumber: index + 1,
    attempt,
  }));
});

export const buildListeningResearchExportRows = (data: TeacherClassData, includedUsers: Set<string>): unknown[][] => {
  const maps = identityMaps(data);
  const sessionMap = new Map<string, TeacherSession>(data.sessions.map((session) => [session.id, session]));
  const events = data.events
    .filter((event) => includedUsers.has(event.user_id) && event.module === 'listening')
    .sort((a, b) => a.occurred_at.localeCompare(b.occurred_at) || a.sequence_no - b.sequence_no);
  const completedAttempts = new Set(events
    .filter((event) => event.event_type === 'lesson_completed' && event.attempt_id)
    .map((event) => event.attempt_id as string));
  const attempts = archiveAttempts(data);
  const archiveByAttemptId = new Map(attempts
    .filter((item) => item.attempt.attemptId)
    .map((item) => [item.attempt.attemptId as string, item]));
  const attemptOrder = new Map<string, number>();
  const nextOrder = new Map<string, number>();
  events.filter((event) => event.event_type === 'lesson_started' && event.attempt_id).forEach((event) => {
    const courseId = courseIdFor(event);
    const group = `${event.user_id}:${courseId}`;
    const current = nextOrder.get(group) ?? 0;
    if (!attemptOrder.has(event.attempt_id as string)) {
      attemptOrder.set(event.attempt_id as string, current + 1);
      nextOrder.set(group, current + 1);
    }
  });
  const recordMap = new Map(data.listeningRecords.map((record) => [`${record.user_id}:${record.course_id}`, record]));
  const rows: unknown[][] = [[
    '班级', '姓名', '学号', '匿名编号', '课程ID', '课程名称', '学习轮次序号', '学习轮次ID', '会话ID',
    '时间（北京时间）', '事件序号', '步骤编号', '步骤名称', '事件类型', '事件名称', '活动', '题目',
    '作答阶段', '作答次数', '学生答案', '标准答案', '是否正确', '片段ID', '片段名称', '主动重听次数',
    '帮助类型', '帮助级别', '错误类型', '策略选择', '最终反思或个人表达', '本轮次是否完成',
    '课程当前状态', '技术错误或中断', '站点', '设备', '事件ID', 'UTC时间', '原始属性JSON',
  ]];
  events.forEach((event) => {
    const courseId = courseIdFor(event);
    const session = sessionMap.get(event.session_id);
    let archive = event.attempt_id ? archiveByAttemptId.get(event.attempt_id) : undefined;
    if (!archive && event.event_type === 'lesson_completed') {
      archive = attempts
        .filter((item) => item.userId === event.user_id && item.courseId === courseId)
        .sort((a, b) => Math.abs(Date.parse(a.attempt.completedAt) - Date.parse(event.occurred_at))
          - Math.abs(Date.parse(b.attempt.completedAt) - Date.parse(event.occurred_at)))[0];
    }
    const record = recordMap.get(`${event.user_id}:${courseId}`);
    const isCompletion = event.event_type === 'lesson_completed';
    const technicalIssue = event.event_type === 'media_error'
      ? `${exportValue(property(event, 'media'))}/${exportValue(property(event, 'reason'))}`
      : event.event_type === 'request_timeout' ? 'request_timeout' : '';
    rows.push([
      ...identityCells(data, maps, event.user_id),
      courseId,
      exportValue(property(event, 'course_title')) || archive?.attempt.courseTitle || COURSE_TITLES[courseId] || '',
      event.attempt_id ? attemptOrder.get(event.attempt_id) || archive?.attemptNumber || '' : '',
      event.attempt_id,
      event.session_id,
      beijingDateTime(event.occurred_at),
      event.sequence_no,
      stepFor(event),
      stepLabelFor(event),
      event.event_type,
      EVENT_LABELS[event.event_type] || event.event_type,
      exportValue(property(event, 'activity_label')),
      exportValue(property(event, 'question_label')),
      exportValue(property(event, 'response_stage')),
      exportValue(property(event, 'response_number')),
      exportValue(property(event, 'selected_answer') ?? property(event, 'entered_answer')),
      exportValue(property(event, 'expected_answer')),
      exportValue(property(event, 'correct')),
      exportValue(property(event, 'clip_id') ?? property(event, 'speaker_id') ?? property(event, 'section_id')),
      exportValue(property(event, 'clip_label') ?? property(event, 'speaker_name') ?? property(event, 'section_label')),
      exportValue(property(event, 'replay_number')),
      exportValue(property(event, 'support_label')),
      exportValue(property(event, 'support_level')),
      exportValue(property(event, 'error_type')),
      isCompletion && archive ? archive.attempt.strategies.join('；') : '',
      isCompletion && archive ? archive.attempt.personalExpression || '' : '',
      event.attempt_id && completedAttempts.has(event.attempt_id) ? '是' : '否',
      record?.status === 'completed' ? '已完成' : record?.status === 'in_progress' ? '进行中' : '',
      technicalIssue,
      session?.site || '',
      session?.device_category || '',
      event.id,
      event.occurred_at,
      JSON.stringify(event.properties ?? {}),
    ]);
  });
  return rows;
};
